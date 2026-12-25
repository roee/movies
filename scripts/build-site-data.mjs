// Turns data/ into public/data/site.json, the one file the website loads.
import fs from "node:fs";
import { loadRatings, read } from "./lib.mjs";

const ratings = new Map(loadRatings().map((r) => [r.id, r]));
const names = new Map(JSON.parse(read("people.json")).map((p) => [p.id, p.name]));
const byTitle = new Map();
for (const c of JSON.parse(read("credits.json"))) (byTitle.get(c.title) ?? byTitle.set(c.title, []).get(c.title)).push(c);

const people = [], index = new Map();
const person = (id) => {
  if (!index.has(id)) { index.set(id, people.length); people.push([id, names.get(id)]); }
  return index.get(id);
};
const TV = new Set(["tvSeries", "tvMiniSeries", "tvEpisode"]);
const titles = JSON.parse(read("titles.json")).filter((t) => ratings.has(t.id)).map((t) => {
  const r = ratings.get(t.id);
  const credits = (byTitle.get(t.id) ?? []).sort((a, b) => a.position - b.position);
  const role = (...roles) => credits.filter((c) => roles.includes(c.role)).map((c) => person(c.person));
  return {
    id: t.id, title: t.title, year: t.year, tv: TV.has(t.type), runtime: t.runtime, genres: t.genres,
    imdb: t.imdbRating, votes: t.imdbVotes, mine: r.rating, on: r.ratedOn, est: r.estimated || undefined,
    director: role("director"), writer: role("writer"), producer: role("producer"),
    actor: role("actor"), actress: role("actress"),
  };
});
const out = new URL("../public/data/", import.meta.url);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(new URL("site.json", out), JSON.stringify({ people, titles }));
console.log(`site.json: ${titles.length} titles, ${people.length} people, ${Math.round(fs.statSync(new URL("site.json", out)).size / 1024)} KB`);
