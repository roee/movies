import fs from "node:fs";

export const DATA = new URL("../data/", import.meta.url);
export const read = (name) => fs.readFileSync(new URL(name, DATA), "utf8");
export const has = (name) => fs.existsSync(new URL(name, DATA));
/** Writes beside the file and swaps it in, so a run that is cut short never leaves half a file. */
export const write = (name, text) => {
  fs.writeFileSync(new URL(`${name}.part`, DATA), text);
  fs.renameSync(new URL(`${name}.part`, DATA), new URL(name, DATA));
};
export const json = (name, empty) => (has(name) ? JSON.parse(read(name)) : empty);

/** A setting from the environment or .env.local. */
export function setting(name) {
  const file = new URL("../.env.local", import.meta.url);
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  return process.env[name] || text.match(new RegExp(`^${name}=(\\S+)`, "m"))?.[1];
}

export const IMG = new URL("../public/data/img/", import.meta.url);
/** Whether a saved picture is there and complete: a cut-off download has the right start but not the right end. */
export function intact(file) {
  let b;
  try { b = fs.readFileSync(new URL(encodeURIComponent(file), IMG)); } catch { return false; }
  if (b.length < 500) return false;
  if (b[0] === 0xff && b[1] === 0xd8) return b.subarray(-64).includes(Buffer.from([0xff, 0xd9]));
  if (b.readUInt32BE(0) === 0x89504e47) return b.subarray(-64).includes("IEND");
  if (b.toString("latin1", 8, 12) === "WEBP") return b.readUInt32LE(4) + 8 <= b.length;
  return b.toString("latin1", 0, 4) === "GIF8" && b.subarray(-8).includes(0x3b);
}

/** Minimal CSV reader: quoted fields, doubled quotes, commas and line breaks inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i]])));
}

/**
 * Ratings from data/ratings.csv (IMDb's own export, or any CSV with Const, Your Rating, Date Rated).
 *
 * IMDb keeps only the date of your LATEST rating. If data/watch-order.txt exists (title ids from your
 * watch history sorted by "Date added", oldest first), a title whose rating date is later than that of
 * something added after it must have been re-rated. Its first date is then estimated as the earliest
 * rating date among the titles added after it.
 *
 * Ratings changed since `npm run update` came into use don't need estimating: data/changes.json has what they were.
 */
export function loadRatings() {
  const ratings = parseCsv(read("ratings.csv"))
    .map((r) => ({ id: r["Const"], rating: Number(r["Your Rating"]), lastRatedOn: (r["Date Rated"] || "").slice(0, 10) }))
    .filter((r) => /^tt\d+$/.test(r.id) && r.rating >= 1 && r.rating <= 10 && /^\d{4}-\d\d-\d\d$/.test(r.lastRatedOn))
    .map((r) => ({ ...r, ratedOn: r.lastRatedOn, estimated: false }));
  const before = new Map(); // each changed title's first entry
  for (const c of json("changes.json", [])) if (!before.has(c.id)) before.set(c.id, c);
  if (has("watch-order.txt")) {
    const byId = new Map(ratings.map((r) => [r.id, r]));
    const order = read("watch-order.txt").split(/\s+/).map((id) => byId.get(id)).filter(Boolean);
    let earliestAfter = "9999";
    for (let i = order.length - 1; i >= 0; i--) {
      const r = order[i];
      const on = before.get(r.id)?.lastRatedOn ?? r.lastRatedOn;
      if (on > earliestAfter) { r.ratedOn = earliestAfter; r.estimated = true; }
      else earliestAfter = on;
    }
  }
  for (const r of ratings) {
    const first = before.get(r.id);
    if (first) { r.ratedOn = first.ratedOn; r.estimated = first.estimated; }
  }
  return ratings;
}
