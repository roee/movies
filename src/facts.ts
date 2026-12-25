import { OWNER } from "./config";
import { Role, Site, Title, byMine, count, groupBy, mean, plural } from "./data";

/** One card of the front-page carousel: `films` or `people` are the big picture, `more` a row of small posters. */
export type Fact = { label: string; title: string; detail: string; to: string; films?: Title[]; people?: number[]; more?: Title[] };

const few = (ts: Title[]) => [...ts].sort(byMine).slice(0, 5);

const gap = (t: Title) => t.mine - (t.imdb ?? t.mine);
const versus = (t: Title) => `${OWNER} says ${t.mine}, IMDb says ${t.imdb?.toFixed(1)}`;

/** Ranked lists that have a page of their own. */
export const LISTS: Record<string, { title: string; lead: string; pick: (ts: Title[]) => Title[] }> = {
  defended: {
    title: `${OWNER} against the world`, lead: `The movies ${OWNER} rates furthest above IMDb's voters, boldest first.`,
    pick: (ts) => ts.filter((t) => gap(t) > 0).sort((a, b) => gap(b) - gap(a) || (b.votes ?? 0) - (a.votes ?? 0)).slice(0, 48),
  },
  snubbed: {
    title: "Everyone loves it. Almost everyone.", lead: `The movies ${OWNER} rates furthest below IMDb's voters, harshest first.`,
    pick: (ts) => ts.filter((t) => gap(t) < 0).sort((a, b) => gap(a) - gap(b) || (b.votes ?? 0) - (a.votes ?? 0)).slice(0, 48),
  },
  gems: {
    title: "Hidden gems", lead: `Movies ${OWNER} rated 9 or 10 that the fewest people on IMDb have rated.`,
    pick: (ts) => ts.filter((t) => t.mine >= 9 && t.votes).sort((a, b) => a.votes! - b.votes!).slice(0, 48),
  },
  tens: { title: "Perfect 10s", lead: `Every movie ${OWNER} rated 10.`, pick: (ts) => ts.filter((t) => t.mine === 10).sort(byMine) },
};

const ranked = (titles: Title[], role: Role) => [...groupBy(titles, (t) => t[role])].map(([p, ts]) => ({ p, ts, avg: mean(ts.map((t) => t.mine)) }));
const most = (titles: Title[], role: Role) => ranked(titles, role).sort((a, b) => b.ts.length - a.ts.length || b.avg - a.avg)[0];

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

  const director = most(titles, "director");
  person("Most-watched director", director, plural(director?.ts.length ?? 0, "movie"));
  list("Boldest defence", "defended", versus);
  const actor = most(titles, "actor"), actress = most(titles, "actress");
  person("Most-watched actor", actor, plural(actor?.ts.length ?? 0, "movie"));
  person("Most-watched actress", actress, plural(actress?.ts.length ?? 0, "movie"));

  const pairs = groupBy(titles, (t) => t.director.flatMap((d) => [...t.actor, ...t.actress].filter((a) => a !== d).map((a) => `${d}/${a}`)));
  const duo = [...pairs].sort((a, b) => b[1].length - a[1].length)[0];
  if (duo) {
    const [d, a] = duo[0].split("/").map(Number);
    out.push({ label: "Favourite double act", title: `${people[d][1]} and ${people[a][1]}`, detail: `${plural(duo[1].length, "movie")} together`, to: `#/duo/${people[d][0]}/${people[a][0]}`, people: [d, a], more: few(duo[1]) });
  }
  list("Coldest shoulder", "snubbed", versus);
  const loved = ranked(titles, "director").filter((r) => r.ts.length >= 5 && r.p !== director?.p).sort((a, b) => b.avg - a.avg || b.ts.length - a.ts.length)[0];
  person("Most-loved director", loved, `${loved?.avg.toFixed(1)} average over ${loved?.ts.length} movies`);
  list("Best-kept secret", "gems", (t) => `From ${t.year}. Only ${count(t.votes!)} IMDb votes`);
  const year = [...groupBy(titles, (t) => [t.year])].filter(([, ts]) => ts.length >= 15).map(([y, ts]) => ({ y, ts, avg: mean(ts.map((t) => t.mine)) })).sort((a, b) => b.avg - a.avg)[0];
  if (year) out.push({ label: "Golden year", title: String(year.y), detail: `${year.avg.toFixed(1)} average over ${year.ts.length} movies`, to: `#/year/${year.y}`, films: few(year.ts).slice(0, 1), more: few(year.ts).slice(1) });
  return out;
}
