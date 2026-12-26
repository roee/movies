// Looks up rated titles in IMDb's public datasets (https://datasets.imdbws.com, personal and non-commercial use) and
// keeps only the matching rows. Titles already in data/ are left alone, so after the first run (about 1.4 GB streamed,
// nothing large stored) only new ones are looked up, and each file is dropped as soon as they have been found.
//   --all      start again from nothing
//   --refresh  also update IMDb's average and vote count for every title (8 MB)
import { createGunzip } from "node:zlib";
import { Readable } from "node:stream";
import { json, loadRatings, write } from "./lib.mjs";

const all = process.argv.includes("--all"), refresh = process.argv.includes("--refresh");
const rated = new Set(loadRatings().map((r) => r.id));
if (!rated.size) throw new Error("No ratings found in data/ratings.csv");

const old = (name) => (all ? [] : json(name, []));
const titles = new Map(old("titles.json").filter((t) => rated.has(t.id)).map((t) => [t.id, t]));
const people = new Map(old("people.json").map((p) => [p.id, p]));
const credits = new Map(); // "title|person|role" -> credit
for (const c of old("credits.json")) if (titles.has(c.title)) credits.set(`${c.title}|${c.person}|${c.role}`, c);
const wanted = new Set([...rated].filter((id) => !titles.has(id)));

/** Calls onRow(fields) for each row whose first column is in `ids`. Rows are grouped by that column, so it stops once past the last one. */
async function scan(file, ids, onRow) {
  if (!ids.size) return;
  const started = Date.now(), found = new Set();
  let done = false;
  const res = await fetch(`https://datasets.imdbws.com/${file}.tsv.gz`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  let rest = Buffer.alloc(0), seen = 0, kept = 0;
  const line = (buf, from, to) => {
    seen++;
    const tab = buf.indexOf(9, from);
    const id = tab < 0 || tab > to ? "" : buf.latin1Slice(from, tab);
    if (!ids.has(id)) { done = found.size === ids.size; return; }
    found.add(id);
    kept++;
    onRow(buf.utf8Slice(from, to).split("\t").map((v) => (v === "\\N" ? null : v)));
  };
  for await (const chunk of Readable.fromWeb(res.body).pipe(createGunzip({ chunkSize: 1 << 20 }))) {
    const buf = rest.length ? Buffer.concat([rest, chunk]) : chunk;
    let from = 0, nl;
    while (!done && (nl = buf.indexOf(10, from)) >= 0) { line(buf, from, nl); from = nl + 1; }
    if (done) break;
    rest = buf.subarray(from);
  }
  if (!done && rest.length) line(rest, 0, rest.length);
  console.log(`${file}: kept ${kept} rows, read ${seen} in ${Math.round((Date.now() - started) / 1000)}s`);
}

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
const fresh = new Set([...wanted].filter((id) => titles.has(id))); // the rest aren't in IMDb's files yet
await scan("title.ratings", refresh ? new Set(titles.keys()) : fresh, ([id, avg, votes]) => {
  const t = titles.get(id);
  if (t) { t.imdbRating = +avg; t.imdbVotes = +votes; }
});
await scan("title.crew", fresh, ([id, directors, writers]) => {
  directors?.split(",").forEach((p, i) => add(id, p, "director", i + 1));
  writers?.split(",").forEach((p, i) => add(id, p, "writer", i + 1));
});
const KEEP = new Set(["actor", "actress", "self", "director", "writer", "producer"]);
await scan("title.principals", fresh, ([id, ordering, person, category, , characters]) => {
  if (KEEP.has(category)) add(id, person, category, +ordering, characters ? JSON.parse(characters) : null);
});

await scan("name.basics", new Set([...credits.values()].map((c) => c.person).filter((id) => !people.has(id))), ([id, name, born, died, professions]) =>
  people.set(id, { id, name, born: born && +born, died: died && +died, professions: professions ? professions.split(",") : [] }));

const credited = new Set([...credits.values()].map((c) => c.person));
const kept = [...credits.values()].filter((c) => people.has(c.person) && titles.has(c.title));
write("titles.json", JSON.stringify([...titles.values()]));
write("credits.json", JSON.stringify(kept));
write("people.json", JSON.stringify([...people.values()].filter((p) => credited.has(p.id))));
console.log(`${fresh.size} new titles, ${titles.size} in all, ${credited.size} people, ${kept.length} credits`);
const missing = [...wanted].filter((id) => !titles.has(id));
if (missing.length) console.log("Not in IMDb's datasets:", missing.join(" "));
