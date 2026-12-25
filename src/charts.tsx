import React, { useMemo, useState } from "react";
import { OWNER } from "./config";
import { Face, Poster } from "./images";
import { Role, Site, Title, byMine, chainTo, count, decade, groupBy, mean, plural, reach, seat } from "./data";

export type Open = (heading: string, titles: Title[]) => void;
type Props = { site: Site; titles: Title[]; open: Open; low: number };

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
export function Versus({ titles, open, low }: Props) {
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
  const Row = ({ t }: { t: Title }) => <li><a href={`#/film/${t.id}`}><Poster t={t} /><span>{t.title} <small>{t.year}</small></span></a><b>{t.mine}</b><span>{t.imdb!.toFixed(1)}</span></li>;

  if (!rated.length) return null;
  return (
    <section className="band">
      <h2>{OWNER} against the crowd</h2>
      <p className="lead">{OWNER} scores {Math.round((100 * higher) / rated.length)}% of these movies higher than IMDb's voters do. Brighter squares hold more movies; click one to see them.</p>
      <div className="split">
        <div>
          <div className="grid" style={{ gridTemplateColumns: `24px repeat(${cols.length}, minmax(0, 1fr))` }}>
            {rows.map((m) => [
              <span key={`row${m}`} className="tick">{m}</span>,
              ...cols.map((b) => {
                const hit = cells.get(`${m}|${b}`);
                const where = `${OWNER} ${m}, IMDb ${b.toFixed(1)} to ${(b + 0.4).toFixed(1)}`;
                return hit
                  ? <button key={`${m}|${b}`} data-tip={`${plural(hit.length, "movie")}\n${where}`} aria-label={`${plural(hit.length, "movie")}: ${where}`}
                      style={{ background: seat(low + Math.round((10 - low) * Math.sqrt(hit.length / most))) }}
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

export function Regulars({ site, titles }: Props) {
  const [role, setRole] = useState<Role>("director");
  const [by, setBy] = useState<"count" | "score">("count");
  const [least, setLeast] = useState(5);
  const groups = useMemo(() => [...groupBy(titles, (t) => t[role])].map(([p, ts]) => ({ p, ts, avg: mean(ts.map((t) => t.mine)) })), [titles, role]);
  const rows = groups.filter((g) => by === "count" || g.ts.length >= least)
    .sort((a, b) => (by === "count" ? b.ts.length - a.ts.length || b.avg - a.avg : b.avg - a.avg || b.ts.length - a.ts.length)).slice(0, 15);
  const max = by === "count" ? Math.max(1, ...rows.map((r) => r.ts.length)) : 10;
  return (
    <section className="band deep">
      <h2>The regulars</h2>
      <p className="lead">Each mark is one movie, coloured by {OWNER}'s rating. Click a name for their page.</p>
      <div className="row">
        <Pick label="Role" value={role} options={ROLES} set={setRole} />
        <Pick label="Rank by" value={by} options={{ count: "Most movies", score: "Best average" }} set={setBy} />
        {by === "score" && <label>At least {least} movies <input id="least" type="range" min={2} max={15} value={least} onChange={(e) => setLeast(+e.target.value)} /></label>}
      </div>
      <ol className="people">
        {rows.map(({ p, ts, avg }) => {
          const name = site.people[p][1];
          return (
            <li key={p}>
              <a href={`#/person/${site.people[p][0]}`} data-tip={`${avg.toFixed(1)} average\n${plural(ts.length, "movie")}`}>
                <Face site={site} p={p} />
                <span className="name">{name}</span>
                <span className="marks" style={{ width: by === "count" ? `${(100 * ts.length) / max}%` : "100%" }}>
                  {[...ts].sort(byMine).map((t) => <i key={t.id} style={{ background: seat(t.mine) }} />)}
                </span>
                <b>{by === "count" ? ts.length : avg.toFixed(1)}</b>
              </a>
            </li>
          );
        })}
      </ol>
      {rows.length > 0 && <p><a href={`#/top/${role}${by === "score" ? "/loved" : ""}`}>See all {ROLES[role].toLowerCase()}</a></p>}
      {!rows.length && <p>Nobody has that many movies here. Lower the minimum or clear a filter.</p>}
    </section>
  );
}

type Cut = "decade" | "genre" | "length" | "rated";
const LENGTHS = ["Under 80 min", "80 to 99 min", "100 to 119 min", "120 to 149 min", "150 min and up"];

/** A decade needs this many movies before its percentage can be called the strongest. */
const ENOUGH = 10;

/** How much of each decade was loved: its movies rated 9 or 10, as a number or as a share of all its movies. */
export function Decades({ titles, open }: Props) {
  const [by, setBy] = useState<"number" | "share">("number");
  const groups = useMemo(() => [...groupBy(titles, (t) => [decade(t.year)])].sort((a, b) => a[0] - b[0]).map(([d, ts]) => {
    const loved = ts.filter((t) => t.mine >= 9), tens = loved.filter((t) => t.mine === 10).length;
    return { d, ts, loved, tens, share: loved.length / ts.length };
  }), [titles]);
  const overall = titles.filter((t) => t.mine >= 9).length / titles.length;
  if (groups.length < 2 || !overall) return null;
  const shares = by === "share";
  const size = (g: (typeof groups)[number]) => (shares ? g.share : g.loved.length);
  const thin = (g: (typeof groups)[number]) => shares && g.ts.length < ENOUGH;
  const best = groups.filter((g) => !thin(g) && size(g) > 0).sort((a, b) => size(b) - size(a) || b.share - a.share)[0];
  const top = Math.max(...groups.map(size));
  const high = (v: number) => `calc(var(--plot) * ${v / top})`, percent = (v: number) => `${Math.round(100 * v)}%`;
  return (
    <section className="band">
      <h2>{!best ? `${OWNER}'s strongest decades` : shares ? `The ${best.d}s are ${OWNER}'s strongest decade` : `${OWNER} loves the ${best.d}s most`}</h2>
      <p className="lead">{shares
        ? <>The share of each decade's movies that {OWNER} rated 9 or 10.{best && ` For the ${best.d}s that's ${best.loved.length} of ${best.ts.length}, against ${percent(overall)} across all decades.`}</>
        : <>How many movies from each decade {OWNER} rated 9 or 10.{best && ` The ${best.d}s have ${best.loved.length}, out of ${count(best.ts.length)} watched.`}</>}</p>
      <div className="row"><Pick label="Show" value={by} options={{ number: "Number of movies", share: "% of the decade" }} set={setBy} /></div>
      <div className="era-key"><span><i style={{ background: seat(10) }} /> Rated 10</span><span><i style={{ background: seat(9) }} /> Rated 9</span>{shares && <span><i className="dash" /> All decades, {percent(overall)}</span>}</div>
      <div className="eras">
        {shares && <div className="era-line" style={{ "--at": overall / top } as React.CSSProperties} />}
        {groups.map((g) => (
          <button key={g.d} className={thin(g) ? "era faint" : "era"} onClick={() => open(g.loved.length ? `${g.d}s movies rated 9 or 10` : `${g.d}s`, g.loved.length ? g.loved : g.ts)}
            aria-label={`${g.d}s: ${percent(g.share)}, ${g.loved.length} of ${plural(g.ts.length, "movie")}`}
            data-tip={`${shares ? percent(g.share) : g.loved.length} rated 9 or 10\n${shares ? g.loved.length : percent(g.share)} of ${plural(g.ts.length, "movie")} from the ${g.d}s\n${plural(g.tens, "perfect 10")}`}>
            <span className="era-plot"><b>{shares ? percent(g.share) : g.loved.length}</b>
              <span className="era-bar" style={{ height: high(size(g)) }}>
                {g.tens > 0 && <i style={{ flexGrow: g.tens, background: seat(10) }} />}
                {g.loved.length > g.tens && <i style={{ flexGrow: g.loved.length - g.tens, background: seat(9) }} />}
              </span>
            </span>
            <span className="era-name"><span>{String(g.d).slice(0, 2)}</span>{String(g.d).slice(2)}s</span><small>{shares && g.loved.length} of {g.ts.length}</small>
          </button>
        ))}
      </div>
      {groups.some(thin) && <p className="era-note">Faded decades have fewer than {ENOUGH} movies, too few to judge.</p>}
    </section>
  );
}

export function Breakdown({ titles, open }: Props) {
  const [cut, setCut] = useState<Cut>("decade");
  const groups = useMemo(() => {
    const keys: Record<Cut, (t: Title) => string[]> = {
      decade: (t) => [`${decade(t.year)}s`],
      genre: (t) => t.genres,
      length: (t) => (!t.runtime ? [] : [LENGTHS[[80, 100, 120, 150].filter((m) => t.runtime! >= m).length]]),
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
        <Pick label="Group by" value={cut} options={{ decade: "Release decade", genre: "Genre", length: "Length", rated: "Year rated" }} set={setCut} />
      </div>
      {cut === "rated" && <p className="lead">IMDb only shows when a movie was last rated. Where one was clearly rated before, this uses an estimate of the first date.</p>}
      <div className="cut">
        <div className="line head"><span /><span>Movies</span><span className="legend"><i className="dot" /> {OWNER}'s average <i className="ring" /> IMDb's average</span></div>
        {groups.map((g) => (
          <button className="line" key={g.k} onClick={() => open(g.k, g.ts)} data-tip={`${g.mine.toFixed(2)} ${OWNER}\n${g.imdb.toFixed(2)} IMDb\n${plural(g.ts.length, "movie")}`}>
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
      <p className="lead">Pick any two actors or directors. This finds the shortest link between them using only movies {OWNER} has rated.</p>
      <div className="row">{field("from", "From", from, setFrom)}{field("to", "To", to, setTo)}<button className="solid" onClick={shuffle}>Surprise me</button></div>
      {chain ? (
        <ol className="chain" aria-live="polite">
          {chain.map((c) => (
            <li key={c.person}>
              {c.via !== undefined && <a className="film" href={`#/film/${titles[c.via].id}`}><Poster t={titles[c.via]} /><small>{titles[c.via].title}</small></a>}
              <a className="who" href={`#/person/${site.people[c.person][0]}`}><Face site={site} p={c.person} /><b>{site.people[c.person][1]}</b></a>
            </li>
          ))}
        </ol>
      ) : (
        <p aria-live="polite">{a === undefined || b === undefined ? "Choose two names from the suggestions." : a === b ? "That's the same person twice." : "No link between them in these movies."}</p>
      )}
    </section>
  );
}
