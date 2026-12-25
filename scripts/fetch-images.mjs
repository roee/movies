// Finds a poster for every movie (Wikipedia) and a photo for the people who matter most (Wikimedia Commons),
// matching on IMDb ids through Wikidata. Saves small copies in public/data/img and an index in data/.
// Safe to stop and run again: it skips what it already has. Use "posters" or "people" to run one half.
import fs from "node:fs";
import { read, has, write } from "./lib.mjs";

// Wikimedia allows 10 lookups a minute, across all its sites, to a client that gives no contact details, and 200 to one
// that does (https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits). Set IMAGES_CONTACT to a web page or email to use that.
const CONTACT = process.env.IMAGES_CONTACT;
const HEADERS = { "User-Agent": `movies-site-builder/0.1 (${CONTACT ?? "personal, non-commercial"})` };
const OUT = new URL("../public/data/img/", import.meta.url);
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** One request at a time, spaced out. All lookups share one lane because the limit is shared; pictures have their own. */
const lanes = new Map();
const lane = (host) => (/^(upload|thumb)\./.test(host) ? "pictures" : "lookups");
const GAP = { lookups: CONTACT ? 1000 : 6500, pictures: 700 };
function turn(name) {
  const next = Math.max(Date.now(), lanes.get(name) ?? 0);
  lanes.set(name, next + GAP[name]);
  return wait(next - Date.now());
}
async function get(url, body) {
  const { host } = new URL(url), name = lane(host);
  for (let tries = 0; ; tries++) {
    await turn(name);
    const res = await fetch(url, { headers: HEADERS, ...(body && { method: "POST", body: new URLSearchParams(body) }) }).catch(() => ({ ok: false, status: 0, headers: new Headers() }));
    if (res.ok || res.status === 404) return res;
    if (tries === 7) throw new Error(`${res.status} ${url.slice(0, 100)}`);
    const pause = Math.max(Number(res.headers.get("retry-after")) || 0, Math.min(60, 5 * 2 ** tries)) * 1000;
    console.log(`${host} answered ${res.status}; waiting ${pause / 1000}s`);
    lanes.set(name, Math.max(lanes.get(name) ?? 0, Date.now() + pause));
  }
}
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
async function each(list, workers, job) {
  const queue = [...list];
  await Promise.all(Array.from({ length: workers }, async () => { while (queue.length) await job(queue.shift()); }));
}

/** IMDb id -> { photo: Commons file name, page: English Wikipedia title } */
async function wikidata(ids) {
  const found = new Map();
  await each(chunks(ids, 400), 1, async (part) => {
    const query = `SELECT ?id ?img ?page WHERE { VALUES ?id { ${part.map((i) => `"${i}"`).join(" ")} } ?x wdt:P345 ?id. OPTIONAL { ?x wdt:P18 ?img } OPTIONAL { ?page schema:about ?x; schema:isPartOf <https://en.wikipedia.org/> } }`;
    for (const b of (await (await get("https://query.wikidata.org/sparql?format=json", { query })).json()).results.bindings)
      if (!found.has(b.id.value)) found.set(b.id.value, {
        photo: b.img && decodeURIComponent(b.img.value.split("Special:FilePath/")[1]).replace(/_/g, " "),
        page: b.page && decodeURIComponent(b.page.value.split("/wiki/")[1]).replace(/_/g, " "),
      });
  });
  console.log(`Wikidata knows ${found.size} of ${ids.length}`);
  return ids.filter((id) => found.has(id)).map((id) => [id, found.get(id)]); // most wanted first, as asked
}
/** Asks a wiki about many pages; answers come back under the name that was asked for. `then` runs after each batch. */
async function wiki(host, names, params, use, then) {
  await each(chunks(names, 50), 1, async (part) => {
    const { query } = await (await get(`https://${host}/w/api.php`, { action: "query", format: "json", formatversion: "2", redirects: "1", titles: part.join("|"), ...params })).json();
    const asked = new Map(part.map((n) => [n, n]));
    for (const { from, to } of [...(query.normalized ?? []), ...(query.redirects ?? [])]) if (asked.has(from)) asked.set(to, asked.get(from));
    for (const page of query.pages) use(asked.get(page.title) ?? page.title, page);
    await then();
  });
}
/** Downloads what is queued in `jobs`, emptying it, and writes the index so nothing is lost if the run stops. */
async function save(index, name, jobs) {
  await each(jobs.splice(0), 3, async ([id, url, extra]) => {
    try {
      const res = await get(url);
      const type = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[res.headers.get("content-type")?.split(";")[0]];
      if (!res.ok || !type) throw new Error(`${res.status} ${res.headers.get("content-type")}`);
      const file = `${id}.${type}`;
      fs.writeFileSync(new URL(file, OUT), Buffer.from(await res.arrayBuffer()));
      index[id] = { file, ...extra };
    } catch (e) { console.log("skipped", id, e.message.slice(0, 120)); }
  });
  write(name, JSON.stringify(index));
  console.log(`${name}: ${Object.keys(index).length} saved`);
}
const missing = (index) => (id) => !(index[id] && fs.existsSync(new URL(index[id].file, OUT)));

const site = JSON.parse(fs.readFileSync(new URL("../public/data/site.json", import.meta.url), "utf8"));

async function posters() {
  const index = has("posters.json") ? JSON.parse(read("posters.json")) : {};
  const found = await wikidata([...site.titles].sort((a, b) => b.mine - a.mine || (b.votes ?? 0) - (a.votes ?? 0)).map((t) => t.id).filter(missing(index)));
  const byPage = new Map(found.filter(([, f]) => f.page).map(([id, f]) => [f.page, id]));
  const jobs = [];
  await wiki("en.wikipedia.org", [...byPage.keys()], { prop: "pageimages", piprop: "thumbnail|original|name", pithumbsize: "250", pilimit: "50", pilicense: "any" }, (name, page) => {
    const o = page.original;
    // Posters are tall. A wide picture only counts if it is named as a poster.
    if (byPage.has(name) && page.thumbnail && (o.height > o.width * 1.15 || /poster/i.test(page.pageimage))) jobs.push([byPage.get(name), page.thumbnail.source, { page: name }]);
  }, () => save(index, "posters.json", jobs));
}

async function people() {
  const index = has("photos.json") ? JSON.parse(read("photos.json")) : {};
  // Everyone with two or more movies, and the directors and cast of anything rated 9 or 10.
  const seen = new Map();
  for (const t of site.titles) for (const p of new Set([...t.director, ...t.writer, ...t.producer, ...t.actor, ...t.actress])) seen.set(p, (seen.get(p) ?? 0) + (t.mine >= 9 && (t.director.includes(p) || t.actor.includes(p) || t.actress.includes(p)) ? 2 : 1));
  const found = await wikidata([...seen].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([p]) => site.people[p][0]).filter(missing(index)));
  const byFile = new Map();
  for (const [id, f] of found) if (f.photo) byFile.set(`File:${f.photo}`, [...(byFile.get(`File:${f.photo}`) ?? []), id]);
  const jobs = [];
  const text = (html) => (html ?? "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#0?39;|&quot;/g, "'").replace(/\s+/g, " ").trim().slice(0, 80);
  await wiki("commons.wikimedia.org", [...byFile.keys()], { prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "330", iiextmetadatafilter: "Artist|LicenseShortName" }, (name, page) => {
    const info = page.imageinfo?.[0];
    for (const id of byFile.get(name) ?? []) if (info) jobs.push([id, info.thumburl, { by: text(info.extmetadata?.Artist?.value) || "Unknown", licence: text(info.extmetadata?.LicenseShortName?.value), source: info.descriptionurl }]);
  }, () => save(index, "photos.json", jobs));
}

const half = process.argv[2];
await Promise.all([half !== "people" && posters(), half !== "posters" && people()]);
