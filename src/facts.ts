import { Place, standings } from "./boards";
import { OWNER } from "./config";
import { Site, Title, byMine, count, plural } from "./data";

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

export function facts(site: Site): Fact[] {
  const { titles } = site;
  const out: Fact[] = [];
  /** The winner of a ranking. The card opens the ranking itself; second and third open their own pages. */
  const winner = (label: string, board: string, by: "count" | "score", detail: (r: Place) => string, runners = false) => {
    const [first, ...rest] = standings(site, board, by);
    if (!first) return;
    const best = few(first.ts), faces = first.people.length > 0;
    out.push({
      label, title: first.name, detail: detail(first), to: `#/top/${board}${by === "score" ? "/loved" : ""}`,
      ...(faces ? { people: first.people, more: best } : { films: best.slice(0, 1), more: best.slice(1) }),
      runners: runners ? rest.slice(0, 2).map((r) => ({ name: r.name, detail: detail(r), to: r.to, people: r.people })) : undefined,
    });
  };
  const watched = (r: Place) => plural(r.ts.length, "movie");
  const loved = (r: Place) => `${r.avg.toFixed(1)} average over ${plural(r.ts.length, "movie")}`;
  const list = (label: string, id: string, detail: (t: Title) => string) => {
    const [t, ...rest] = LISTS[id].pick(titles);
    if (t) out.push({ label, title: t.title, detail: detail(t), to: `#/list/${id}`, films: [t], more: rest.slice(0, 5) });
  };

  const top = Math.max(...titles.map((t) => t.mine)), best = titles.filter((t) => t.mine === top);
  const lucky = best[Math.floor(Math.random() * best.length)];
  out.push({ label: `Pulled from ${plural(best.length, `perfect ${top}`)}`, title: lucky.title, detail: String(lucky.year), to: `#/film/${lucky.id}`, films: [lucky], more: few(titles.filter((t) => t !== lucky && t.director.some((d) => lucky.director.includes(d)))) });

  winner("Most-watched director", "director", "count", watched, true);
  list("Boldest defence", "defended", versus);
  winner("Most-watched actor", "actor", "count", watched, true);
  winner("Most-watched actress", "actress", "count", watched, true);
  winner("Favourite double act", "duo", "count", (r) => `${watched(r)} together`, true);
  list("Coldest shoulder", "snubbed", versus);
  winner("Most-loved director", "director", "score", loved);
  list("Best-kept secret", "gems", (t) => `From ${t.year}. Only ${count(t.votes!)} IMDb votes`);
  winner("Golden year", "year", "score", loved);
  return out;
}
