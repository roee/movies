// Copies data/ into the `movies` schema of your Supabase project. Needs `npx supabase login` once,
// and SUPABASE_PROJECT_REF in .env.local. Touches nothing outside that schema. Safe to run again.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { loadRatings, read } from "./lib.mjs";

const root = new URL("..", import.meta.url);
const envFile = new URL(".env.local", root);
const env = fs.existsSync(envFile) ? fs.readFileSync(envFile, "utf8") : "";
const ref = process.env.SUPABASE_PROJECT_REF || env.match(/^SUPABASE_PROJECT_REF=(\w+)/m)?.[1];
if (!ref) throw new Error("Set SUPABASE_PROJECT_REF in .env.local first");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "movies-db-"));
let step = 0;
async function run(sql) {
  const file = path.join(tmp, `step-${step++}.sql`);
  fs.writeFileSync(file, sql);
  await promisify(execFile)("npx", ["--yes", "supabase", "db", "query", `--remote=${ref}`, "--yes", "-o", "json", "-f", file], { cwd: tmp });
}

/** Upserts rows in batches, four at a time. Each batch is one JSON value, so no field is ever pasted into SQL as code. */
async function load(table, columns, key, rows, size = 4000) {
  const names = columns.map((c) => c.split(" ")[0]);
  const rest = names.filter((n) => !key.includes(n));
  const batches = [];
  for (let i = 0; i < rows.length; i += size) batches.push(JSON.stringify(rows.slice(i, i + size)));
  if (batches.some((json) => json.includes("$movies$"))) throw new Error("Unexpected $movies$ in the data");
  const worker = async () => {
    for (let json; (json = batches.pop()); )
      await run(`insert into movies.${table} (${names}) select ${names} from jsonb_to_recordset($movies$${json}$movies$::jsonb) as r(${columns})
on conflict (${key}) do update set ${rest.map((n) => `${n} = excluded.${n}`)};`);
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  console.log(`${table}: ${rows.length} rows`);
}

const titles = JSON.parse(read("titles.json"));
const people = JSON.parse(read("people.json"));
const credits = JSON.parse(read("credits.json"));
const known = new Set(titles.map((t) => t.id));
const ratings = loadRatings().filter((r) => known.has(r.id));

await run(fs.readFileSync(new URL("supabase/schema.sql", root), "utf8"));
await load("titles", ["id text", "type text", "title text", "original_title text", "year int", "end_year int", "runtime_min int", "genres text[]", "imdb_rating numeric", "imdb_votes int"], ["id"],
  titles.map((t) => ({ id: t.id, type: t.type, title: t.title, original_title: t.original, year: t.year, end_year: t.endYear, runtime_min: t.runtime, genres: t.genres, imdb_rating: t.imdbRating, imdb_votes: t.imdbVotes })));
await load("ratings", ["title_id text", "rating smallint", "rated_on date", "rated_on_estimated boolean", "last_rated_on date"], ["title_id"],
  ratings.map((r) => ({ title_id: r.id, rating: r.rating, rated_on: r.ratedOn, rated_on_estimated: r.estimated, last_rated_on: r.lastRatedOn })));
await load("people", ["id text", "name text", "born int", "died int", "professions text[]"], ["id"], people);
await load("credits", ["title_id text", "person_id text", "role text", "position int", "characters text[]"], ["title_id", "person_id", "role"],
  credits.map((c) => ({ title_id: c.title, person_id: c.person, role: c.role, position: c.position, characters: c.characters })));
fs.rmSync(tmp, { recursive: true });
console.log("Done.");
