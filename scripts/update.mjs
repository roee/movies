// Brings the site up to date with only what changed. Put new ratings in data/new.csv (columns Const, Your Rating,
// Date Rated; just the recent ones, or IMDb's whole export), then `npm run update`. Every step compares with what it
// already has, so if one stops, run it again and it carries on.
//   --full     data/new.csv is the whole export: titles missing from it were un-rated, so remove them
//   --refresh  also update IMDb's averages and vote counts
//   --publish  put the result online at the end (see `npm run deploy`)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { DATA, has, json, loadRatings, parseCsv, read, setting, write } from "./lib.mjs";

const flag = (name) => process.argv.includes(`--${name}`);
const days = (from, to) => (Date.parse(to) - Date.parse(from)) / 864e5;
const cell = (v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

function merge() {
  const now = new Map(loadRatings().map((r) => [r.id, r]));
  const rows = new Map(parseCsv(read("ratings.csv")).map((r) => [r["Const"], r]));
  const all = parseCsv(read("new.csv"));
  const ok = (r) => /^tt\d+$/.test(r["Const"]) && /^([1-9]|10)$/.test(r["Your Rating"]) && /^\d{4}-\d\d-\d\d/.test(r["Date Rated"]);
  const news = all.filter(ok);
  if (!news.length) throw new Error("data/new.csv has no ratings in it. It needs the columns Const, Your Rating and Date Rated.");
  if (news.length < all.length) throw new Error(`data/new.csv has ${all.length - news.length} rows that aren't ratings, so nothing was changed.`);

  const changes = json("changes.json", []);
  let added = 0, changed = 0;
  for (const r of news) {
    const id = r["Const"], to = Number(r["Your Rating"]), on = r["Date Rated"].slice(0, 10), old = now.get(id);
    // Older than what we have: a stale file. Same score a day apart: IMDb's pages disagree on time zones.
    if (old && (on < old.lastRatedOn || (to === old.rating && days(old.lastRatedOn, on) <= 1))) continue;
    if (old) {
      // Changed twice in a day: keep one entry, from the first score to the last.
      const same = changes.find((c) => c.id === id && c.changedOn === on);
      if (same) same.to = to;
      else changes.push({ id, from: old.rating, to, changedOn: on, lastRatedOn: old.lastRatedOn, ratedOn: old.ratedOn, estimated: old.estimated });
      changed++;
    } else added++;
    rows.set(id, { ...rows.get(id), ...r, "Date Rated": on });
  }
  let gone = [];
  if (flag("full")) {
    const listed = new Set(news.map((r) => r["Const"]));
    gone = [...rows.keys()].filter((id) => !listed.has(id));
    if (gone.length > Math.max(10, rows.size / 20) && !flag("yes")) throw new Error(`That would remove ${gone.length} of ${rows.size} ratings. If data/new.csv really is your whole export, add --yes. Nothing was changed.`);
    gone.forEach((id) => rows.delete(id));
  }
  // Changes first: if this stops in between, running it again finishes the job without losing the old scores.
  if (changed) write("changes.json", JSON.stringify(changes));
  const columns = [...new Set(["Const", "Your Rating", "Date Rated", ...[...rows.values()].flatMap(Object.keys)])];
  if (added || changed || gone.length) write("ratings.csv", [columns, ...[...rows.values()].map((r) => columns.map((c) => r[c] ?? ""))].map((r) => r.map(cell).join(",")).join("\n") + "\n");
  fs.renameSync(new URL("new.csv", DATA), new URL("merged.csv", DATA));
  console.log(`Ratings: ${added} new, ${changed} changed, ${gone.length} removed, ${rows.size} in all`);
}

const step = (name, ...args) => {
  console.log(`\n${name}`);
  execFileSync("npm", ["run", "-s", name, ...(args.length ? ["--", ...args] : [])], { stdio: "inherit", cwd: new URL("..", import.meta.url) });
};

if (flag("publish") && !setting("PAGES_PROJECT")) throw new Error("Set PAGES_PROJECT in .env.local first, or leave out --publish");
if (!has("ratings.csv")) throw new Error("No data/ratings.csv yet. Do the first setup in README.md, then use this for later changes.");
if (has("new.csv")) merge();
else console.log("No data/new.csv, so no new ratings. Checking that everything else is up to date.");
step("credits", ...(flag("refresh") ? ["--refresh"] : []));
step("data");
step("images");
step("data");
step("check");
if (setting("SUPABASE_PROJECT_REF")) step("db");
if (flag("publish")) step("deploy");
else console.log("\nDone here. Look at it with `npm run dev`, then `npm run deploy` puts it online.");
