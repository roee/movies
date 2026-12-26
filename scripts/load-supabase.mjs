// Copies data/ into the `movies` schema of your Supabase project. Needs `npx supabase login` once,
// and SUPABASE_PROJECT_REF in .env.local. Touches nothing outside that schema. Safe to run again: data/synced.json
// holds a fingerprint of every row already there, so only rows that changed are sent. Add --all to send everything.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { json, loadRatings, read, setting, write } from "./lib.mjs";

const root = new URL("..", import.meta.url);
const ref = setting("SUPABASE_PROJECT_REF");
if (!ref) throw new Error("Set SUPABASE_PROJECT_REF in .env.local first");

const hash = (text) => createHash("sha1").update(text).digest("base64").slice(0, 12);
let done = json("synced.json", {});
if (process.argv.includes("--all") || done.ref !== ref) done = { ref, tables: {} };
const remember = () => write("synced.json", JSON.stringify(done));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "movies-db-"));
let step = 0;
async function run(sql) {
  const file = path.join(tmp, `step-${step++}.sql`);
  fs.writeFileSync(file, sql);
  await promisify(execFile)("npx", ["--yes", "supabase", "db", "query", `--remote=${ref}`, "--yes", "-o", "json", "-f", file], { cwd: tmp });
}

const quote = (rows) => {
  const text = JSON.stringify(rows);
  if (text.includes("$movies$")) throw new Error("Unexpected $movies$ in the data");
  return `$movies$${text}$movies$::jsonb`;
};
/** Runs sql(rows) over the rows in batches, four at a time. Rows go in as one JSON value, never pasted into SQL as code. */
async function batches(rows, sql, size = 4000) {
  const queue = [];
  for (let i = 0; i < rows.length; i += size) queue.push(rows.slice(i, i + size));
  await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await run(sql(queue.pop())); }));
}
const gone = [];
/** Sends the rows that are new or different, and notes those that have gone from data/ for removal at the end. */
async function load(table, columns, key, rows) {
  const names = columns.map((c) => c.split(" ")[0]);
  const rest = names.filter((n) => !key.includes(n));
  const old = done.tables[table] ?? {}, now = {};
  const changed = rows.filter((r) => {
    const id = key.map((k) => r[k]).join("|");
    now[id] = hash(JSON.stringify(names.map((n) => r[n])));
    return old[id] !== now[id];
  });
  await batches(changed, (part) => `insert into movies.${table} (${names}) select ${names} from jsonb_to_recordset(${quote(part)}) as r(${columns})
on conflict (${key}) do update set ${rest.map((n) => `${n} = excluded.${n}`)};`);
  const extra = Object.keys(old).filter((id) => !now[id]);
  done.tables[table] = { ...old, ...now };
  remember();
  if (extra.length) gone.unshift(async () => {
    const rowsGone = extra.map((id) => Object.fromEntries(id.split("|").map((v, i) => [key[i], v])));
    const types = key.map((k) => columns.find((c) => c.startsWith(`${k} `)));
    await batches(rowsGone, (part) => `delete from movies.${table} t using jsonb_to_recordset(${quote(part)}) as r(${types}) where ${key.map((k) => `t.${k} = r.${k}`).join(" and ")};`);
    extra.forEach((id) => delete done.tables[table][id]);
    remember();
    console.log(`${table}: ${extra.length} removed`);
  });
  console.log(`${table}: ${changed.length} of ${rows.length} rows sent`);
}

const titles = JSON.parse(read("titles.json"));
const people = JSON.parse(read("people.json"));
const credits = JSON.parse(read("credits.json"));
const known = new Set(titles.map((t) => t.id));
const ratings = loadRatings().filter((r) => known.has(r.id));

const schema = fs.readFileSync(new URL("supabase/schema.sql", root), "utf8");
if (done.schema !== hash(schema)) { await run(schema); done.schema = hash(schema); remember(); }
await load("titles", ["id text", "type text", "title text", "original_title text", "year int", "end_year int", "runtime_min int", "genres text[]", "imdb_rating numeric", "imdb_votes int"], ["id"],
  titles.map((t) => ({ id: t.id, type: t.type, title: t.title, original_title: t.original, year: t.year, end_year: t.endYear, runtime_min: t.runtime, genres: t.genres, imdb_rating: t.imdbRating, imdb_votes: t.imdbVotes })));
await load("ratings", ["title_id text", "rating smallint", "rated_on date", "rated_on_estimated boolean", "last_rated_on date"], ["title_id"],
  ratings.map((r) => ({ title_id: r.id, rating: r.rating, rated_on: r.ratedOn, rated_on_estimated: r.estimated, last_rated_on: r.lastRatedOn })));
await load("people", ["id text", "name text", "born int", "died int", "professions text[]"], ["id"], people);
await load("credits", ["title_id text", "person_id text", "role text", "position int", "characters text[]"], ["title_id", "person_id", "role"],
  credits.map((c) => ({ title_id: c.title, person_id: c.person, role: c.role, position: c.position, characters: c.characters })));
await load("rating_changes", ["title_id text", "changed_on date", "old_rating smallint", "new_rating smallint", "old_rated_on date"], ["title_id", "changed_on"],
  json("changes.json", []).filter((c) => known.has(c.id)).map((c) => ({ title_id: c.id, changed_on: c.changedOn, old_rating: c.from, new_rating: c.to, old_rated_on: c.lastRatedOn })));
for (const remove of gone) await remove();
fs.rmSync(tmp, { recursive: true });
console.log("Done.");
