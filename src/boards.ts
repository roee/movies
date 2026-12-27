import { OWNER } from "./config";
import { Job, Site, Title, credited, groupBy, mean } from "./data";

/** One row of a ranking: a person, a pair or a year, with every movie that counts towards it. */
export type Place = { name: string; to: string; people: number[]; ts: Title[]; avg: number };
/** `least` is how many movies a place needs before its average can be ranked; `floor` how many before it is listed at all. */
type Board = { title: string; one: string; lead: string; least: number; floor: number };

const job = (title: string, one: string, did: string): Board => ({ title, one, lead: `Everyone who ${did} a movie ${OWNER} has rated.`, least: 5, floor: 1 });
export const BOARDS: Record<string, Board> = {
  director: job("Directors", "director", "directed"),
  actor: job("Actors", "actor", "acted in"),
  actress: job("Actresses", "actress", "acted in"),
  cast: job("Actors and actresses", "actor or actress", "acted in"),
  writer: job("Writers", "writer", "wrote"),
  producer: job("Producers", "producer", "produced"),
  duo: { title: "Double acts", one: "double act", lead: `Every director and performer ${OWNER} has seen work together at least twice.`, least: 3, floor: 2 },
  year: { title: "Years", one: "year", lead: `Every release year ${OWNER} has rated a movie from.`, least: 15, floor: 1 },
};

const place = (name: string, to: string, people: number[], ts: Title[]): Place => ({ name, to, people, ts, avg: mean(ts.map((t) => t.mine)) });

function places({ people, titles }: Site, id: string): Place[] {
  if (id === "year") return [...groupBy(titles, (t) => [t.year])].map(([y, ts]) => place(String(y), `#/year/${y}`, [], ts));
  if (id !== "duo") return [...groupBy(titles, (t) => credited(t, id as Job))].map(([p, ts]) => place(people[p][1], `#/person/${people[p][0]}`, [p], ts));
  const pairs = groupBy(titles, (t) => t.director.flatMap((d) => [...t.actor, ...t.actress].filter((a) => a !== d).map((a) => `${d}/${a}`)));
  return [...pairs].map(([k, ts]) => {
    const pair = k.split("/").map(Number);
    return place(pair.map((p) => people[p][1]).join(" and "), `#/duo/${pair.map((p) => people[p][0]).join("/")}`, pair, ts);
  });
}

/** The ways to order a ranking, with the ending each has in the address of a ranking page. */
export type By = "count" | "score" | "loved" | "tens";
export const ORDERS: Record<By, string> = { count: "Most movies", score: "Best average", loved: "Most 9s & 10s", tens: "Most 10s" };
export const ENDINGS: Record<By, string> = { count: "", score: "/loved", loved: "/nines", tens: "/tens" };
export const loves = (ts: Title[]) => ts.filter((t) => t.mine >= 9).length;
export const tens = (ts: Title[]) => ts.filter((t) => t.mine === 10).length;

/** A whole ranking. Equal places are split by the measure that says most next: average, number of movies, or 10s. */
export function standings(site: Site, id: string, by: By, least = BOARDS[id].least): Place[] {
  const { floor } = BOARDS[id], met = new Set<string>();
  return places(site, id)
    .filter((r) => r.ts.length >= (by === "score" ? least : floor) && (by !== "loved" || loves(r.ts) > 0) && (by !== "tens" || tens(r.ts) > 0))
    .sort((a, b) => (by === "count" ? b.ts.length - a.ts.length || b.avg - a.avg
      : by === "score" ? b.avg - a.avg || b.ts.length - a.ts.length
      : by === "tens" ? tens(b.ts) - tens(a.ts) || loves(b.ts) - loves(a.ts) || b.avg - a.avg
      : loves(b.ts) - loves(a.ts) || tens(b.ts) - tens(a.ts) || b.avg - a.avg))
    // Two people who direct and act for each other show up both ways round; keep the first.
    .filter(({ people }) => { const k = [...people].sort().join(); return people.length < 2 || (!met.has(k) && met.add(k)); });
}
