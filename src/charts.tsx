import { useMemo, useState } from "react";
import { OWNER } from "./config";
import { RAMP, Role, Site, Title, byMine, chainTo, count, decade, groupBy, mean, plural, reach } from "./data";

export type Open = (heading: string, titles: Title[]) => void;
type Props = { site: Site; titles: Title[]; open: Open };

export function Pick<T extends string>({ label, value, options, set }: { label: string; value: T; options: Record<T, string>; set: (v: T) => void }) {
  return (
    <div className="pick" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map((k) => (
        <button key={k} aria-pressed={k === value} onClick={() => set(k)}>{options[k]}</button>
      ))}
    </div>
  );
}

/** Roee's score against IMDb's, as a grid of counts. */
export function Versus({ titles, open }: Props) {
  const rated = titles.filter((t) => t.imdb !== null);
  const bin = (t: Title) => Math.floor(t.imdb! * 2) / 2;
  const cells = groupBy(rated, (t) => [`${t.mine}|${bin(t)}`]);
  const most = Math.max(1, ...[...cells.values()].map((c) => c.length));
  const bins = rated.map(bin), mine = rated.map((t) => t.mine);
  const cols: number[] = [], rows: number[] = [];
  for (let b = Math.min(...bins); b <= Math.max(...bins); b += 0.5) cols.push(b);
  for (let m = Math.max(...mine); m >= Math.min(...mine); m--) rows.push(m);
  const gap = (t: Title) => t.mine - t.imdb!;
  const sorted = [...rated].sort((a, b) => gap(b) - gap(a) || (b.votes ?? 0) - (a.votes ?? 0));
  const higher = rated.filter((t) => gap(t) > 0).length;
  const Row = ({ t }: { t: Title }) => <li><span>{t.title} <small>{t.year}</small></span><b>{t.mine}</b><span>{t.imdb!.toFixed(1)}</span></li>;

  if (!rated.length) return null;
  return (
    <section className="band">
      <h2>{OWNER} against the crowd</h2>
      <p className="lead">{OWNER} scores {Math.round((100 * higher) / rated.length)}% of these titles higher than IMDb's voters do. Brighter squares hold more titles; click one to see them.</p>
      <div className="split">
        <div>
          <div className="grid" style={{ gridTemplateColumns: `24px repeat(${cols.length}, minmax(0, 1fr))` }}>
            {rows.map((m) => [
              <span key={`row${m}`} className="tick">{m}</span>,
              ...cols.map((b) => {
                const hit = cells.get(`${m}|${b}`);
                const where = `${OWNER} ${m}, IMDb ${b.toFixed(1)} to ${(b + 0.4).toFixed(1)}`;
                return hit
                  ? <button key={`${m}|${b}`} data-tip={`${plural(hit.length, "title")}\n${where}`} aria-label={`${plural(hit.length, "title")}: ${where}`}
                      style={{ background: RAMP[Math.max(3, Math.min(10, 3 + Math.round(7 * Math.sqrt(hit.length / most))))] }}
                      onClick={() => open(where, hit)} />
                  : <i key={`${m}|${b}`} />;
              }),
            ])}
            <span />
            {cols.map((b) => <span key={b} className="tick">{Number.isInteger(b) ? b : ""}</span>)}
          </div>
          <p className="axis">Across: IMDb's rating. Down: {OWNER}'s.</p>
        </div>
        <div className="pair">
          <div><h3>Liked far more</h3><ol className="duel"><li className="head"><span /><span>{OWNER}</span><span>IMDb</span></li>{sorted.slice(0, 4).map((t) => <Row key={t.id} t={t} />)}</ol></div>
          <div><h3>Liked far less</h3><ol className="duel"><li className="head"><span /><span>{OWNER}</span><span>IMDb</span></li>{sorted.slice(-4).reverse().map((t) => <Row key={t.id} t={t} />)}</ol></div>
        </div>
      </div>
    </section>
  );
}

const ROLES: Record<Role, string> = { director: "Directors", actor: "Actors", actress: "Actresses", writer: "Writers", producer: "Producers" };

export function Regulars({ site, titles: all, open }: Props) {
  const [role, setRole] = useState<Role>("director");
  // A series lists everyone who ever directed or wrote an episode, so those two rank movies only,
  // unless the filters leave nothing but TV.
  const moviesOnly = (role === "director" || role === "writer") && all.some((t) => !t.tv);
  const titles = useMemo(() => (moviesOnly ? all.filter((t) => !t.tv) : all), [all, moviesOnly]);
  const [by, setBy] = useState<"count" | "score">("count");
  const [least, setLeast] = useState(5);
  const groups = useMemo(() => [...groupBy(titles, (t) => t[role])].map(([p, ts]) => ({ p, ts, avg: mean(ts.map((t) => t.mine)) })), [titles, role]);
  const rows = groups.filter((g) => by === "count" || g.ts.length >= least)
    .sort((a, b) => (by === "count" ? b.ts.length - a.ts.length || b.avg - a.avg : b.avg - a.avg || b.ts.length - a.ts.length)).slice(0, 15);
  const max = by === "count" ? Math.max(1, ...rows.map((r) => r.ts.length)) : 10;
  return (
    <section className="band deep">
      <h2>The regulars</h2>
      <p className="lead">Each mark is one title, coloured by {OWNER}'s rating. Click a name to see them all.{moviesOnly && " Directors and writers are ranked on movies only."}</p>
      <div className="row">
        <Pick label="Role" value={role} options={ROLES} set={setRole} />
        <Pick label="Rank by" value={by} options={{ count: "Most titles", score: "Best average" }} set={setBy} />
        {by === "score" && <label>At least {least} titles <input id="least" type="range" min={2} max={15} value={least} onChange={(e) => setLeast(+e.target.value)} /></label>}
      </div>
      <ol className="people">
        {rows.map(({ p, ts, avg }) => {
          const name = site.people[p][1];
          return (
            <li key={p}>
              <button onClick={() => open(`${name}, ${ROLES[role].toLowerCase().replace(/(ss)?(es|s)$/, "$1")}`, ts)}
                data-tip={`${avg.toFixed(1)} average\n${plural(ts.length, "title")}`}>
                <span className="name">{name}</span>
                <span className="marks" style={{ width: by === "count" ? `${(100 * ts.length) / max}%` : "100%" }}>
                  {[...ts].sort(byMine).map((t) => <i key={t.id} style={{ background: RAMP[t.mine] }} />)}
                </span>
                <b>{by === "count" ? ts.length : avg.toFixed(1)}</b>
              </button>
            </li>
          );
        })}
      </ol>
      {!rows.length && <p>Nobody has that many titles here. Lower the minimum or clear a filter.</p>}
    </section>
  );
}

type Cut = "decade" | "genre" | "length" | "rated";
const LENGTHS = ["Under 80 min", "80 to 99 min", "100 to 119 min", "120 to 149 min", "150 min and up"];

export function Breakdown({ titles, open }: Props) {
  const [cut, setCut] = useState<Cut>("decade");
  const groups = useMemo(() => {
    const keys: Record<Cut, (t: Title) => string[]> = {
      decade: (t) => [`${decade(t.year)}s`],
      genre: (t) => t.genres,
      length: (t) => (t.tv || !t.runtime ? [] : [LENGTHS[[80, 100, 120, 150].filter((m) => t.runtime! >= m).length]]),
      rated: (t) => [t.on.slice(0, 4)],
    };
    const rows = [...groupBy(titles, keys[cut])].map(([k, ts]) => ({ k, ts, mine: mean(ts.map((t) => t.mine)), imdb: mean(ts.filter((t) => t.imdb).map((t) => t.imdb!)) }));
    if (cut === "genre") return rows.filter((r) => r.ts.length >= 5).sort((a, b) => b.ts.length - a.ts.length);
    if (cut === "length") return rows.sort((a, b) => LENGTHS.indexOf(a.k) - LENGTHS.indexOf(b.k));
    return rows.sort((a, b) => a.k.localeCompare(b.k));
  }, [titles, cut]);
  const most = Math.max(1, ...groups.map((g) => g.ts.length));
  const avgs = groups.flatMap((g) => [g.mine, g.imdb]);
  const lo = Math.floor(Math.min(...avgs)), hi = Math.ceil(Math.max(...avgs));
  const x = (v: number) => `${(100 * (v - lo)) / Math.max(1, hi - lo)}%`;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  if (!groups.length) return null;
  return (
    <section className="band">
      <h2>What gets watched, and what gets loved</h2>
      <div className="row">
        <Pick label="Group by" value={cut} options={{ decade: "Release decade", genre: "Genre", length: "Movie length", rated: "Year rated" }} set={setCut} />
      </div>
      {cut === "rated" && <p className="lead">IMDb only shows when a title was last rated. Where a title was clearly rated before, this uses an estimate of the first date.</p>}
      <div className="cut">
        <div className="line head"><span /><span>Titles</span><span className="legend"><i className="dot" /> {OWNER}'s average <i className="ring" /> IMDb's average</span></div>
        {groups.map((g) => (
          <button className="line" key={g.k} onClick={() => open(g.k, g.ts)} data-tip={`${g.mine.toFixed(2)} ${OWNER}\n${g.imdb.toFixed(2)} IMDb\n${plural(g.ts.length, "title")}`}>
            <span>{g.k}</span>
            <span className="bar"><i style={{ width: `${(82 * g.ts.length) / most}%` }} /><b>{count(g.ts.length)}</b></span>
            <span className="track">
              <u style={{ left: x(Math.min(g.mine, g.imdb)), right: `calc(100% - ${x(Math.max(g.mine, g.imdb))})` }} />
              <i className="ring" style={{ left: x(g.imdb) }} /><i className="dot" style={{ left: x(g.mine) }} />
            </span>
          </button>
        ))}
        <div className="line head"><span /><span /><span className="track ticks">{ticks.map((t) => <em key={t} style={{ left: x(t) }}>{t}</em>)}</span></div>
      </div>
    </section>
  );
}

export function Degrees({ site, titles }: Props) {
  const { byName, famous, names, start } = useMemo(() => {
    const seen = groupBy(titles, (t) => [...t.actor, ...t.actress, ...t.director]);
    const ranked = [...seen].sort((a, b) => b[1].length - a[1].length).map(([p]) => p);
    const byName = new Map<string, number>();
    ranked.forEach((p) => { const k = site.people[p][1].toLowerCase(); if (!byName.has(k)) byName.set(k, p); });
    const famous = ranked.filter((p) => seen.get(p)!.length >= 3);
    // Opens on the most-seen person and the familiar face who is farthest from them.
    const known = new Set(famous), far = famous.length ? [...reach(titles, famous[0]).keys()].filter((p) => known.has(p)).pop() : undefined;
    const start = [famous[0], far].map((p) => (p === undefined ? "" : site.people[p][1]));
    return { byName, famous, names: ranked.map((p) => site.people[p][1]), start };
  }, [site, titles]);
  const [from, setFrom] = useState(start[0]);
  const [to, setTo] = useState(start[1]);
  const a = byName.get(from.trim().toLowerCase()), b = byName.get(to.trim().toLowerCase());
  const back = useMemo(() => (a === undefined ? null : reach(titles, a)), [titles, a]);
  const chain = back && b !== undefined && a !== b ? chainTo(back, b) : null;
  const shuffle = () => {
    const any = () => site.people[famous[Math.floor(Math.random() * famous.length)]][1];
    if (famous.length > 1) { setFrom(any()); setTo(any()); }
  };
  const field = (id: string, label: string, value: string, set: (v: string) => void) => (
    <label>{label}
      <input id={id} list={`${id}-list`} value={value} onChange={(e) => set(e.target.value)} autoComplete="off" />
      <datalist id={`${id}-list`}>{(value.length > 1 ? names.filter((n) => n.toLowerCase().includes(value.toLowerCase())) : names).slice(0, 12).map((n, i) => <option key={i} value={n} />)}</datalist>
    </label>
  );
  return (
    <section className="band deep">
      <h2>Six degrees of {OWNER}</h2>
      <p className="lead">Pick any two actors or directors. This finds the shortest link between them using only titles {OWNER} has rated.</p>
      <div className="row">{field("from", "From", from, setFrom)}{field("to", "To", to, setTo)}<button className="solid" onClick={shuffle}>Surprise me</button></div>
      {chain ? (
        <ol className="chain" aria-live="polite">
          {chain.map((c) => (
            <li key={c.person}>
              {c.via !== undefined && <span className="film" style={{ background: RAMP[titles[c.via].mine] }} data-dark={titles[c.via].mine < 7 || undefined}>{titles[c.via].title} <small>{titles[c.via].year}</small></span>}
              <strong>{site.people[c.person][1]}</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p aria-live="polite">{a === undefined || b === undefined ? "Choose two names from the suggestions." : a === b ? "That's the same person twice." : "No link between them in these titles."}</p>
      )}
    </section>
  );
}
