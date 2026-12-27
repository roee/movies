// Checks that every picture the site uses is saved and complete, and lists the movies without a poster. Repair what it
// finds with `npm run images`, or `npm run images -- --retry` to look again for the ones that had no picture.
//   --live  check the published site (SITE_URL in .env.local) instead: the page with its styles
//           and script, the data file, and every picture not yet seen there
//   --all   with --live, check every picture again
import fs from "node:fs";
import { intact, json, setting, write } from "./lib.mjs";

const text = fs.readFileSync(new URL("../public/data/site.json", import.meta.url), "utf8");
const site = JSON.parse(text);
const files = [...new Set([...site.titles.map((t) => t.poster), ...site.people.map((p) => p[2]?.file)].filter(Boolean))];

if (process.argv.includes("--live")) {
  const base = setting("SITE_URL")?.replace(/\/$/, "");
  if (!base) throw new Error("Set SITE_URL in .env.local first");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /** Runs test() up to five times: a new version can take a moment to reach every server. */
  const settle = async (test) => { for (let n = 0; n < 5; n++) { if (await test().catch(() => false)) return true; await wait(2000 * (n + 1)); } return false; };
  const same = await settle(async () => (await (await fetch(`${base}/data/site.json`, { cache: "no-store" })).text()) === text);
  // The published page must be the one just built, and its script and styles must arrive as such, not as an error page.
  const built = new URL("../dist/index.html", import.meta.url);
  const page = !fs.existsSync(built) || await settle(async () => {
    const want = fs.readFileSync(built, "utf8").match(/app\/[^"]+\.(?:js|css)/g);
    const html = await (await fetch(`${base}/`, { cache: "no-store" })).text();
    const types = await Promise.all(want.map(async (f) => { const r = await fetch(`${base}/${f}`); return r.ok && /javascript|css/.test(r.headers.get("content-type")); }));
    return want.every((f) => html.includes(f)) && types.every(Boolean);
  });
  const known = json("live.json", {});
  const seen = new Set(known.base === base && !process.argv.includes("--all") ? known.files : []);
  const queue = files.filter((f) => !seen.has(f)), total = queue.length, bad = [];
  await Promise.all(Array.from({ length: 24 }, async () => {
    for (let f; (f = queue.pop()); ) {
      const ok = await settle(async () => { const r = await fetch(`${base}/data/img/${encodeURIComponent(f)}`, { method: "HEAD", signal: AbortSignal.timeout(15000) }); return r.ok && r.headers.get("content-type")?.startsWith("image/"); });
      if (ok) seen.add(f); else bad.push(f);
    }
  }));
  write("live.json", JSON.stringify({ base, files: files.filter((f) => seen.has(f)) }));
  console.log(`${base}: page ${page ? "loads" : "DOES NOT load as built"}; data ${same ? "matches" : "DOES NOT match this copy"}; ${total} pictures checked, ${bad.length} not loading${bad.length ? `: ${bad.join(", ")}` : ""}`);
  if (!page || !same || bad.length) process.exitCode = 1;
} else {
  const bad = files.filter((f) => !intact(f));
  const none = site.titles.filter((t) => !t.poster);
  console.log(`${files.length} pictures, ${bad.length} missing or damaged${bad.length ? ` (run npm run images): ${bad.join(", ")}` : ""}`);
  if (none.length) console.log(`${none.length} movies have no poster and show a title card: ${none.map((t) => `${t.title} (${t.year})`).join(", ")}`);
  if (bad.length) process.exitCode = 1;
}
