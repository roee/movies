// Turns data/ into public/data/site.json, the one file the website loads. Movies only: TV ratings stay in data/.
import fs from "node:fs";
import { has, loadRatings, read } from "./lib.mjs";

const ratings = new Map(loadRatings().map((r) => [r.id, r]));
const names = new Map(JSON.parse(read("people.json")).map((p) => [p.id, p.name]));
const byTitle = new Map();
for (const c of JSON.parse(read("credits.json"))) (byTitle.get(c.title) ?? byTitle.set(c.title, []).get(c.title)).push(c);

// Both are written by `npm run images`; the site works without them.
const posters = has("posters.json") ? JSON.parse(read("posters.json")) : {};
const photos = has("photos.json") ? JSON.parse(read("photos.json")) : {};

const people = [], index = new Map();
const person = (id) => {
  if (!index.has(id)) { index.set(id, people.length); people.push(photos[id] ? [id, names.get(id), photos[id]] : [id, names.get(id)]); }
  return index.get(id);
};
const MOVIES = new Set(["movie", "tvMovie", "video", "short"]);
const rated = JSON.parse(read("titles.json")).filter((t) => ratings.has(t.id));
const titles = rated.filter((t) => MOVIES.has(t.type)).map((t) => {
  const r = ratings.get(t.id);
  const credits = (byTitle.get(t.id) ?? []).sort((a, b) => a.position - b.position);
  const role = (...roles) => credits.filter((c) => roles.includes(c.role)).map((c) => person(c.person));
  return {
    id: t.id, title: t.title, year: t.year, runtime: t.runtime, genres: t.genres,
    imdb: t.imdbRating, votes: t.imdbVotes, mine: r.rating, on: r.ratedOn, est: r.estimated || undefined, poster: posters[t.id]?.file,
    director: role("director"), writer: role("writer"), producer: role("producer"),
    actor: role("actor"), actress: role("actress"),
  };
});
const out = new URL("../public/data/", import.meta.url);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(new URL("site.json", out), JSON.stringify({ people, titles }));
console.log(`site.json: ${titles.length} movies (${rated.length - titles.length} TV titles left out), ${people.length} people, ${Math.round(fs.statSync(new URL("site.json", out)).size / 1024)} KB`);
