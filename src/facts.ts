import { OWNER } from "./config";
import { Role, Site, Title, byMine, count, groupBy, mean, plural } from "./data";

/** One card of the front-page carousel: `films` or `people` are the big picture, `more` a row of small posters. */
export type Fact = { label: string; title: string; detail: string; to: string; films?: Title[]; people?: number[]; more?: Title[]; runners?: Runner[] };
/** Second and third place, shown beside the winner. */
export type Runner = { name: string; detail: string; to: string; people: number[] };

const few = (ts: Title[]) => [...ts].sort(byMine).slice(0, 5);

const gap = (t: Title) => t.mine - (t.imdb ?? t.mine);
const versus = (t: Title) => `${OWNER} says ${t.mine}, IMDb says ${t.imdb?.toFixed(1)}`;

/** How far below IMDb's score, in whole points, a rating must be to count as a snub. */
const SNUB = 2;

/** Ranked lists that have a page of their own. */
export const LISTS: Record<string, { title: string; lead: string; pick: (ts: Title[]) => Title[] }> = {
  defended: {
    title: `${OWNER} against the world`, lead: `The movies ${OWNER} rates furthest above IMDb's voters, boldest first.`,
    pick: (ts) => ts.filter((t) => gap(t) > 0).sort((a, b) => gap(b) - gap(a) || (b.votes ?? 0) - (a.votes ?? 0)).slice(0, 48),
  },
  snubbed: {
    title: "Everyone loves it. Almost everyone.", lead: `The movies ${OWNER} rates at least ${SNUB} points below IMDb's voters, harshest first.`,
    pick: (ts) => ts.filter((t) => gap(t) <= -SNUB).sort((a, b) => gap(a) - gap(b) || (b.votes ?? 0) - (a.votes ?? 0)),
  },
  gems: {
    title: "Hidden gems", lead: `Movies ${OWNER} rated 9 or 10 that the fewest people on IMDb have rated.`,
    pick: (ts) => ts.filter((t) => t.mine >= 9 && t.votes).sort((a, b) => a.votes! - b.votes!).slice(0, 48),
  },
  tens: { title: "Perfect 10s", lead: `Every movie ${OWNER} rated 10.`, pick: (ts) => ts.filter((t) => t.mine === 10).sort(byMine) },
};

const ranked = (titles: Title[], role: Role) => [...groupBy(titles, (t) => t[role])].map(([p, ts]) => ({ p, ts, avg: mean(ts.map((t) => t.mine)) }));
const most = (titles: Title[], role: Role) => ranked(titles, role).sort((a, b) => b.ts.length - a.ts.length || b.avg - a.avg);

export function facts({ people, titles }: Site): Fact[] {
  const out: Fact[] = [];
  const person = (label: string, hit: { p: number; ts: Title[] } | undefined, detail: string) =>
    hit && out.push({ label, title: people[hit.p][1], detail, to: `#/person/${people[hit.p][0]}`, people: [hit.p], more: few(hit.ts) });
  const list = (label: string, id: string, detail: (t: Title) => string) => {
    const [t, ...rest] = LISTS[id].pick(titles);
    if (t) out.push({ label, title: t.title, detail: detail(t), to: `#/list/${id}`, films: [t], more: rest.slice(0, 5) });
  };

  const top = Math.max(...titles.map((t) => t.mine)), best = titles.filter((t) => t.mine === top);
  const lucky = best[Math.floor(Math.random() * best.length)];
  out.push({ label: `Pulled from ${plural(best.length, `perfect ${top}`)}`, title: lucky.title, detail: String(lucky.year), to: `#/film/${lucky.id}`, films: [lucky], more: few(titles.filter((t) => t !== lucky && t.director.some((d) => lucky.director.includes(d)))) });

  const podium = (label: string, role: Role) => {
    const [first, ...rest] = most(titles, role);
    if (!first) return undefined;
    person(label, first, plural(first.ts.length, "movie"));
    out[out.length - 1].runners = rest.slice(0, 2).map(({ p, ts }) => ({ name: people[p][1], detail: plural(ts.length, "movie"), to: `#/person/${people[p][0]}`, people: [p] }));
    return first;
  };
  const director = podium("Most-watched director", "director");
  list("Boldest defence", "defended", versus);
  podium("Most-watched actor", "actor");
  podium("Most-watched actress", "actress");

  const pairs = groupBy(titles, (t) => t.director.flatMap((d) => [...t.actor, ...t.actress].filter((a) => a !== d).map((a) => `${d}/${a}`)));
  // Two people who direct and act for each other would show up both ways round; keep the first.
  const met = new Set<string>();
  const duos = [...pairs].map(([k, ts]) => ({ pair: k.split("/").map(Number), ts, avg: mean(ts.map((t) => t.mine)) }))
    .sort((a, b) => b.ts.length - a.ts.length || b.avg - a.avg)
    .filter(({ pair }) => { const k = [...pair].sort().join(); return !met.has(k) && met.add(k); })
    .slice(0, 3).map(({ pair, ts }) => ({ name: pair.map((p) => people[p][1]).join(" and "), detail: `${plural(ts.length, "movie")} together`, to: `#/duo/${pair.map((p) => people[p][0]).join("/")}`, people: pair, ts }));
  if (duos.length) {
    const [{ name, detail, to, people: pair, ts }, ...runners] = duos;
    out.push({ label: "Favourite double act", title: name, detail, to, people: pair, more: few(ts), runners });
  }
  list("Coldest shoulder", "snubbed", versus);
  const loved = ranked(titles, "director").filter((r) => r.ts.length >= 5 && r.p !== director?.p).sort((a, b) => b.avg - a.avg || b.ts.length - a.ts.length)[0];
  person("Most-loved director", loved, `${loved?.avg.toFixed(1)} average over ${loved?.ts.length} movies`);
  list("Best-kept secret", "gems", (t) => `From ${t.year}. Only ${count(t.votes!)} IMDb votes`);
  const year = [...groupBy(titles, (t) => [t.year])].filter(([, ts]) => ts.length >= 15).map(([y, ts]) => ({ y, ts, avg: mean(ts.map((t) => t.mine)) })).sort((a, b) => b.avg - a.avg)[0];
  if (year) out.push({ label: "Golden year", title: String(year.y), detail: `${year.avg.toFixed(1)} average over ${year.ts.length} movies`, to: `#/year/${year.y}`, films: few(year.ts).slice(0, 1), more: few(year.ts).slice(1) });
  return out;
}
