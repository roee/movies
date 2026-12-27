export type Role = "director" | "writer" | "producer" | "actor" | "actress";
export type Title = {
  id: string; title: string; year: number; runtime: number | null; genres: string[];
  imdb: number | null; votes: number | null; mine: number; on: string; est?: boolean; poster?: string; wide?: boolean;
} & Record<Role, number[]>;
/** A role, or everyone on screen. */
export type Job = Role | "cast";
export const credited = (t: Title, job: Job) => (job === "cast" ? [...new Set([...t.actor, ...t.actress])] : t[job]);
export type Photo = { file: string; by: string; licence: string; source: string };
export type Person = [id: string, name: string, photo?: Photo];
export type Site = { people: Person[]; titles: Title[] };

/** null when there is no data yet, as in a fresh clone. */
export async function loadSite(): Promise<Site | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/site.json`);
    return res.ok ? ((await res.json()) as Site) : null;
  } catch {
    return null;
  }
}

/** Rating colours come from the current palette: --r1 to --r10 for the fill, --t1 to --t10 for text on it. */
export const seat = (rating: number) => `var(--r${rating})`;

export const count = (n: number) => n.toLocaleString("en-US");
export const plural = (n: number, one: string, many = one + "s") => `${count(n)} ${n === 1 ? one : many}`;
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const decade = (year: number) => Math.floor(year / 10) * 10;
export const imdbUrl = (id: string) => `https://www.imdb.com/${id.startsWith("nm") ? "name" : "title"}/${id}/`;
export const byMine = (a: Title, b: Title) => b.mine - a.mine || (b.imdb ?? 0) - (a.imdb ?? 0);
export const runtime = (m: number | null) => (m ? `${m >= 60 ? `${Math.floor(m / 60)}h ` : ""}${m % 60}m` : null);
export const month = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", year: "numeric" });

export function groupBy<K, T = Title>(items: T[], keys: (t: T) => K[]) {
  const out = new Map<K, T[]>();
  for (const t of items) for (const k of new Set(keys(t))) out.has(k) ? out.get(k)!.push(t) : out.set(k, [t]);
  return out;
}

export type Link = { person: number; via?: number };
type Step = { person: number; via: number } | null;
/** Everyone reachable from one person through shared titles (cast or director), nearest first, with the step back. */
export function reach(titles: Title[], from: number) {
  const cast = (t: Title) => [...t.actor, ...t.actress, ...t.director];
  const seenIn = groupBy([...titles.keys()], (i) => cast(titles[i]));
  const back = new Map<number, Step>(seenIn.has(from) ? [[from, null]] : []);
  const used = new Set<number>();
  for (const p of back.keys()) for (const i of seenIn.get(p)!) { // a Map also visits keys added during the loop
    if (used.has(i)) continue;
    used.add(i);
    for (const q of cast(titles[i])) if (!back.has(q)) back.set(q, { person: p, via: i });
  }
  return back;
}

/** The shortest chain to one person, read off the result of reach(). */
export function chainTo(back: Map<number, Step>, to: number): Link[] | null {
  if (!back.has(to)) return null;
  const chain: Link[] = [];
  for (let at: number | undefined = to; at !== undefined; ) {
    const step: Step | undefined = back.get(at);
    chain.unshift({ person: at, via: step?.via });
    at = step?.person;
  }
  return chain;
}
