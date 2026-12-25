// Looks up every rated title in IMDb's public datasets (https://datasets.imdbws.com, personal and
// non-commercial use) and keeps only the matching rows. About 1.4 GB is streamed; nothing large is stored.
import { createGunzip } from "node:zlib";
import { Readable } from "node:stream";
import { loadRatings, write } from "./lib.mjs";

const wanted = new Set(loadRatings().map((r) => r.id));
if (!wanted.size) throw new Error("No ratings found in data/ratings.csv");

/** Calls onRow(fields) for each row whose first column is in `ids`. */
async function scan(file, ids, onRow) {
  const started = Date.now();
  const res = await fetch(`https://datasets.imdbws.com/${file}.tsv.gz`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  let rest = Buffer.alloc(0), seen = 0, kept = 0;
  const line = (buf, from, to) => {
    seen++;
    const tab = buf.indexOf(9, from);
    if (tab < 0 || tab > to || !ids.has(buf.latin1Slice(from, tab))) return;
    kept++;
    onRow(buf.utf8Slice(from, to).split("\t").map((v) => (v === "\\N" ? null : v)));
  };
  for await (const chunk of Readable.fromWeb(res.body).pipe(createGunzip({ chunkSize: 1 << 20 }))) {
    const buf = rest.length ? Buffer.concat([rest, chunk]) : chunk;
    let from = 0, nl;
    while ((nl = buf.indexOf(10, from)) >= 0) { line(buf, from, nl); from = nl + 1; }
    rest = buf.subarray(from);
  }
  if (rest.length) line(rest, 0, rest.length);
  console.log(`${file}: kept ${kept} of ${seen} rows in ${Math.round((Date.now() - started) / 1000)}s`);
}

const titles = new Map();
const credits = new Map(); // "title|person|role" -> credit
const add = (title, person, role, position, characters = null) => {
  const key = `${title}|${person}|${role}`;
  const old = credits.get(key);
  if (!old) credits.set(key, { title, person, role, position, characters });
  else if (characters && !old.characters) old.characters = characters;
};

await scan("title.basics", wanted, ([id, type, title, original, , start, end, runtime, genres]) =>
  titles.set(id, {
    id, type, title, original, year: start && +start, endYear: end && +end,
    runtime: runtime && +runtime, genres: genres ? genres.split(",") : [], imdbRating: null, imdbVotes: null,
  }));
await scan("title.ratings", wanted, ([id, avg, votes]) => {
  const t = titles.get(id);
  if (t) { t.imdbRating = +avg; t.imdbVotes = +votes; }
});
await scan("title.crew", wanted, ([id, directors, writers]) => {
  directors?.split(",").forEach((p, i) => add(id, p, "director", i + 1));
  writers?.split(",").forEach((p, i) => add(id, p, "writer", i + 1));
});
const KEEP = new Set(["actor", "actress", "self", "director", "writer", "producer"]);
await scan("title.principals", wanted, ([id, ordering, person, category, , characters]) => {
  if (KEEP.has(category)) add(id, person, category, +ordering, characters ? JSON.parse(characters) : null);
});

const people = new Map();
await scan("name.basics", new Set([...credits.values()].map((c) => c.person)), ([id, name, born, died, professions]) =>
  people.set(id, { id, name, born: born && +born, died: died && +died, professions: professions ? professions.split(",") : [] }));

const kept = [...credits.values()].filter((c) => people.has(c.person) && titles.has(c.title));
write("titles.json", JSON.stringify([...titles.values()]));
write("credits.json", JSON.stringify(kept));
write("people.json", JSON.stringify([...people.values()]));
const roles = {};
kept.forEach((c) => (roles[c.role] = (roles[c.role] || 0) + 1));
console.log({ rated: wanted.size, titles: titles.size, people: people.size, credits: kept.length, droppedCredits: credits.size - kept.length, roles });
const missing = [...wanted].filter((id) => !titles.has(id));
if (missing.length) console.log("Not in IMDb's datasets:", missing.join(" "));
