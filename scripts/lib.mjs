import fs from "node:fs";

export const DATA = new URL("../data/", import.meta.url);
export const read = (name) => fs.readFileSync(new URL(name, DATA), "utf8");
export const has = (name) => fs.existsSync(new URL(name, DATA));
export const write = (name, text) => fs.writeFileSync(new URL(name, DATA), text);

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
 */
export function loadRatings() {
  const ratings = parseCsv(read("ratings.csv"))
    .map((r) => ({ id: r["Const"], rating: Number(r["Your Rating"]), lastRatedOn: (r["Date Rated"] || "").slice(0, 10) }))
    .filter((r) => /^tt\d+$/.test(r.id) && r.rating >= 1 && r.rating <= 10 && /^\d{4}-\d\d-\d\d$/.test(r.lastRatedOn))
    .map((r) => ({ ...r, ratedOn: r.lastRatedOn, estimated: false }));
  if (has("watch-order.txt")) {
    const byId = new Map(ratings.map((r) => [r.id, r]));
    const order = read("watch-order.txt").split(/\s+/).map((id) => byId.get(id)).filter(Boolean);
    let earliestAfter = "9999";
    for (let i = order.length - 1; i >= 0; i--) {
      const r = order[i];
      if (r.lastRatedOn > earliestAfter) { r.ratedOn = earliestAfter; r.estimated = true; }
      else earliestAfter = r.lastRatedOn;
    }
  }
  return ratings;
}
