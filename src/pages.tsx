import { useMemo, useState } from "react";
import { BOARDS, standings } from "./boards";
import { OWNER } from "./config";
import { LISTS } from "./facts";
import { Face, Faces, Poster, Wall, imageUrl } from "./images";
import { Pick } from "./charts";
import { Role, Site, Title, byMine, groupBy, imdbUrl, mean, month, plural, runtime } from "./data";

const JOBS: [Role, string][] = [["director", "directed"], ["writer", "wrote"], ["producer", "produced"], ["actor", "acted in"], ["actress", "acted in"]];
const everyone = (t: Title) => [...new Set([...t.director, ...t.actor, ...t.actress])];
const average = (ts: Title[]) => mean(ts.map((t) => t.mine)).toFixed(1);
const crowd = (ts: Title[]) => mean(ts.filter((t) => t.imdb).map((t) => t.imdb!)).toFixed(1);

function Numbers({ of }: { of: [string, string | number][] }) {
  return <dl className="figures">{of.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
function Credit({ site, p }: { site: Site; p: number }) {
  const photo = site.people[p][2];
  return photo ? <small className="credit">Photo of {site.people[p][1]}: <a href={photo.source} target="_blank" rel="noreferrer">{photo.by}{photo.licence && `, ${photo.licence}`}</a></small> : null;
}
function SortedWall({ titles }: { titles: Title[] }) {
  const [by, setBy] = useState<"mine" | "year">("mine");
  const list = useMemo(() => [...titles].sort(by === "mine" ? byMine : (a, b) => a.year - b.year || byMine(a, b)), [titles, by]);
  return <><Pick label="Order" value={by} options={{ mine: "Best first", year: "By year" }} set={setBy} /><Wall titles={list} /></>;
}

function Film({ site, t }: { site: Site; t: Title }) {
  const cast = [...t.actor, ...t.actress];
  const more = site.titles.filter((o) => o !== t && o.director.some((d) => t.director.includes(d))).sort(byMine);
  return (
    <>
      <header className="band stage">
        {t.poster && <img className="backdrop" src={imageUrl(t.poster)} alt="" />}
        <div className="lead-in">
          <Poster t={t} />
          <div>
            <h1>{t.title}</h1>
            <p>{[t.year, runtime(t.runtime), t.genres.join(", ")].filter(Boolean).join(" · ")}</p>
            <Numbers of={[[OWNER, t.mine], ["IMDb", t.imdb?.toFixed(1) ?? "None"]]} />
            <p>Rated {t.est && "around "}{month(t.on)}. <a href={imdbUrl(t.id)} target="_blank" rel="noreferrer">See it on IMDb</a></p>
          </div>
        </div>
      </header>
      <section className="band deep"><h2>Who made it</h2>
        <Faces site={site} people={[...t.director.map((p): [number, string] => [p, "Director"]), ...cast.filter((p) => !t.director.includes(p)).map((p): [number, string] => [p, "Cast"])]} />
      </section>
      {more.length > 0 && <section className="band"><h2>More from {t.director.map((d) => site.people[d][1]).join(" and ")}</h2><Wall titles={more} /></section>}
    </>
  );
}

function Person({ site, p }: { site: Site; p: number }) {
  const jobs = JOBS.map(([role, verb]) => ({ role, verb, ts: site.titles.filter((t) => t[role].includes(p)) })).filter((j) => j.ts.length);
  const ts = [...new Set(jobs.flatMap((j) => j.ts))];
  const [job, setJob] = useState("all");
  const mates = [...groupBy(ts, everyone)].filter(([q, w]) => q !== p && w.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 12);
  return (
    <>
      <header className="band stage">
        {site.people[p][2] && <img className="backdrop" src={imageUrl(site.people[p][2]!.file)} alt="" />}
        <div className="lead-in">
          <Face site={site} p={p} />
          <div>
            <h1>{site.people[p][1]}</h1>
            <p>In {OWNER}'s list: {jobs.map((j) => `${j.verb} ${j.ts.length}`).join(", ")}.</p>
            <Numbers of={[["Movies", ts.length], [`${OWNER}'s average`, average(ts)], ["IMDb's average", crowd(ts)]]} />
            <p><a href={imdbUrl(site.people[p][0])} target="_blank" rel="noreferrer">See them on IMDb</a></p>
            <Credit site={site} p={p} />
          </div>
        </div>
      </header>
      <section className="band">
        <h2>{plural(ts.length, "movie")} {OWNER} has rated</h2>
        {jobs.length > 1 && <Pick label="Role" value={job} options={{ all: "All", ...Object.fromEntries(jobs.map((j) => [j.role, j.verb[0].toUpperCase() + j.verb.slice(1)])) }} set={setJob} />}
        <SortedWall titles={job === "all" ? ts : jobs.find((j) => j.role === job)?.ts ?? ts} />
      </section>
      {mates.length > 0 && <section className="band deep"><h2>Often seen with</h2><Faces site={site} people={mates.map(([q, w]) => [q, plural(w.length, "movie")])} /></section>}
    </>
  );
}

function Duo({ site, a, b }: { site: Site; a: number; b: number }) {
  const ts = site.titles.filter((t) => everyone(t).includes(a) && everyone(t).includes(b));
  return (
    <>
      <header className="band stage"><div className="lead-in">
        <a className="twin" href={`#/person/${site.people[a][0]}`} aria-label={site.people[a][1]}><Face site={site} p={a} /></a><a className="twin" href={`#/person/${site.people[b][0]}`} aria-label={site.people[b][1]}><Face site={site} p={b} /></a>
        <div><h1>{site.people[a][1]} and {site.people[b][1]}</h1><Numbers of={[["Movies together", ts.length], [`${OWNER}'s average`, average(ts)], ["IMDb's average", crowd(ts)]]} /><Credit site={site} p={a} /><Credit site={site} p={b} /></div>
      </div></header>
      <section className="band"><h2>Together on screen</h2><SortedWall titles={ts} /></section>
    </>
  );
}

function Listing({ title, lead, titles }: { title: string; lead: string; titles: Title[] }) {
  return <header className="band"><h1>{title}</h1><p className="lead">{lead}</p><Wall titles={titles} versus /></header>;
}

/** A whole ranking: how many movies, the average, and the three best of each. */
function Ranking({ site, id, loved }: { site: Site; id: string; loved: boolean }) {
  const { title, one, lead, least } = BOARDS[id];
  const rows = useMemo(() => standings(site, id, loved ? "score" : "count"), [site, id, loved]);
  const [shown, setShown] = useState(50);
  return (
    <header className="band">
      <h1>{title}</h1>
      <p className="lead">{loved ? `Ranked by ${OWNER}'s average, for every ${one} with at least ${least} movies.` : lead}</p>
      <Pick label="Rank by" value={loved ? "loved" : "watched"} options={{ watched: "Most watched", loved: "Best average" }} set={(v) => location.replace(`#/top/${id}${v === "loved" ? "/loved" : ""}`)} />
      {rows.length > 0 ? <table className="ranking">
        <thead><tr><th scope="col"><span className="hidden">Place</span></th><th scope="col">{one[0].toUpperCase() + one.slice(1)}</th><th scope="col" className="num">Movies</th><th scope="col" className="num">Average</th><th scope="col">Top 3</th></tr></thead>
        <tbody>{rows.slice(0, shown).map((r, i) => (
          <tr key={r.to}>
            <td className="nth">{i + 1}</td>
            <th scope="row"><a href={r.to}>{r.people.length > 0 && <span className="runner-faces">{r.people.map((p) => <Face key={p} site={site} p={p} />)}</span>}<span>{r.name}</span></a></th>
            <td className="num" data-unit={r.ts.length === 1 ? " movie" : " movies"}>{r.ts.length}</td>
            <td className="num">{r.avg.toFixed(1)}</td>
            <td><span className="best">{[...r.ts].sort(byMine).slice(0, 3).map((t) => <a key={t.id} href={`#/film/${t.id}`} data-tip={`${t.title}\n${t.year}, ${OWNER} says ${t.mine}`} aria-label={`${t.title}, rated ${t.mine}`}><Poster t={t} /></a>)}</span></td>
          </tr>
        ))}</tbody>
      </table> : <p>Nobody has that many movies yet.</p>}
      {rows.length > shown && <button className="solid" onClick={() => setShown(shown + 100)}>Show more of {rows.length.toLocaleString("en-US")}</button>}
    </header>
  );
}

/** Everything behind a #/ address. Unknown addresses get a way home. */
export function Page({ site, route: [kind, id, other] }: { site: Site; route: string[] }) {
  const find = (nm: string) => site.people.findIndex((p) => p[0] === nm);
  const film = kind === "film" && site.titles.find((t) => t.id === id);
  const p = kind === "person" || kind === "duo" ? find(id) : -1, q = kind === "duo" ? find(other) : -1;
  const year = kind === "year" ? site.titles.filter((t) => t.year === +id).sort(byMine) : [];
  const list = kind === "list" && Object.hasOwn(LISTS, id) ? LISTS[id] : null;
  return (
    <>
      <nav className="band back"><a href="#/">All of {OWNER}'s movies</a></nav>
      {film ? <Film key={id} site={site} t={film} />
        : kind === "person" && p >= 0 ? <Person key={id} site={site} p={p} />
        : p >= 0 && q >= 0 ? <Duo site={site} a={p} b={q} />
        : kind === "top" && Object.hasOwn(BOARDS, id) ? <Ranking key={`${id}/${other}`} site={site} id={id} loved={other === "loved"} />
        : list ? <Listing key={id} title={list.title} lead={list.lead} titles={list.pick(site.titles)} />
        : year.length ? <Listing key={id} title={`The movies of ${id}`} lead={`${plural(year.length, "movie")}. ${OWNER}'s average is ${average(year)}; IMDb's is ${crowd(year)}.`} titles={year} />
        : <header className="band"><h1>Nothing at this address</h1></header>}
    </>
  );
}
