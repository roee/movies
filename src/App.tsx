import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import prompt from "../PROMPT.md?raw";
import { Auditorium } from "./Auditorium";
import { Breakdown, Degrees, Regulars, Versus } from "./charts";
import { OWNER, REPO } from "./config";
import { facts } from "./facts";
import { Face, Poster, Wall } from "./images";
import { Page } from "./pages";
import { Palettes } from "./Palettes";
import { PALETTES, applyTheme, savePalette, savedPalette, theme } from "./theme";
import { Site, Title, byMine, count, decade, loadSite, mean, month } from "./data";

type Column = "title" | "year" | "mine" | "imdb" | "on";
const COLUMNS: Record<Column, string> = { title: "Title", year: "Year", mine: OWNER, imdb: "IMDb", on: "Rated" };

function Table({ titles }: { titles: Title[] }) {
  const [by, setBy] = useState<Column>("mine");
  const [down, setDown] = useState(true);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [titles, by, down]);
  const rows = useMemo(() => {
    const cmp = (a: Title, b: Title) => (by === "mine" ? -byMine(a, b) : by === "title" || by === "on" ? a[by].localeCompare(b[by]) : (a[by] ?? 0) - (b[by] ?? 0));
    return [...titles].sort((a, b) => (down ? -cmp(a, b) : cmp(a, b)));
  }, [titles, by, down]);
  const size = 15, pages = Math.max(1, Math.ceil(rows.length / size));
  return (
    <>
      <table>
        <thead><tr>{(Object.keys(COLUMNS) as Column[]).map((c) => (
          <th key={c} className={c} aria-sort={by === c ? (down ? "descending" : "ascending") : undefined}>
            <button onClick={() => { setDown(by === c ? !down : c !== "title"); setBy(c); }}>{COLUMNS[c]}{by === c && (down ? " ↓" : " ↑")}</button>
          </th>))}</tr></thead>
        <tbody>{rows.slice(page * size, (page + 1) * size).map((t) => (
          <tr key={t.id}>
            <td className="title"><a href={`#/film/${t.id}`}>{t.title}</a></td>
            <td>{t.year}</td><td><b>{t.mine}</b></td><td>{t.imdb?.toFixed(1)}</td>
            <td className="on" title={t.est ? "Estimated: IMDb only shows the latest rating date" : undefined}>{t.est && "~"}{month(t.on)}</td>
          </tr>))}</tbody>
      </table>
      {pages > 1 && <div className="row pager">
        <button className="solid" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page + 1} of {pages}</span>
        <button className="solid" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>}
    </>
  );
}

function MakeYours() {
  const [copied, setCopied] = useState("");
  const text = prompt.replaceAll("{{REPO}}", REPO).trim();
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied("Copied. Paste it into Claude Code."); }
    catch { setCopied("Couldn't copy. Select the text and copy it yourself."); }
  };
  return (
    <section className="band yours" id="make-yours">
      <div>
        <h2>Make this one for yourself</h2>
        <p>Paste this prompt into Claude Code. It builds this same site from your own IMDb ratings, on your own computer. You sign in to IMDb yourself, and nothing goes online unless you say so.</p>
        <div className="row"><button className="solid" onClick={copy}>Copy the prompt</button><a href={REPO}>See the code on GitHub</a></div>
        <p role="status">{copied}</p>
      </div>
      <pre tabIndex={0}>{text}</pre>
    </section>
  );
}

/** Ten things worth knowing, each a picture that opens its own page. */
function Gallery({ site }: { site: Site }) {
  const tiles = useMemo(() => facts(site), [site]);
  return (
    <ul className="gallery">
      {tiles.map((f) => (
        <li key={f.label}><a href={f.to}>
          <span className="shot">{f.people?.map((p) => <Face key={p} site={site} p={p} />)}{f.films?.map((t) => <Poster key={t.id} t={t} />)}</span>
          <span className="words"><small>{f.label}</small><b>{f.title}</b><span>{f.detail}</span></span>
        </a></li>
      ))}
    </ul>
  );
}

const readRoute = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

export function App() {
  const [route, setRoute] = useState(readRoute);
  const home = useRef(0), away = useRef(route.length > 0);
  const [site, setSite] = useState<Site | null | undefined>();
  const [palette, setPalette] = useState(savedPalette);
  const [genre, setGenre] = useState("");
  const [era, setEra] = useState("");
  const [find, setFind] = useState("");
  const [sheet, setSheet] = useState<{ heading: string; titles: Title[] } | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => { document.title = `${OWNER}'s movies`; loadSite().then(setSite); }, []);
  useEffect(() => { if (sheet) dialog.current?.showModal(); }, [sheet]);
  useEffect(() => {
    // One tooltip for every mark that carries data-tip, on hover and on keyboard focus.
    const show = (e: Event) => {
      const el = (e.target as Element).closest?.("[data-tip]");
      if (!el) return setTip(null);
      const r = el.getBoundingClientRect();
      const x = e instanceof PointerEvent ? e.clientX : r.left + r.width / 2;
      setTip({ x: Math.min(innerWidth - 100, Math.max(100, x)), y: r.top, lines: el.getAttribute("data-tip")!.split("\n") });
    };
    const hide = () => setTip(null);
    document.addEventListener("pointermove", show);
    document.addEventListener("focusin", show);
    addEventListener("scroll", hide, { passive: true });
    return () => { document.removeEventListener("pointermove", show); document.removeEventListener("focusin", show); removeEventListener("scroll", hide); };
  }, []);

  useEffect(() => {
    history.scrollRestoration = "manual";
    const go = () => { if (!away.current) home.current = scrollY; setSheet(null); dialog.current?.close(); setTip(null); setRoute(readRoute()); };
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  useLayoutEffect(() => { away.current = route.length > 0; scrollTo(0, away.current ? 0 : home.current); }, [route]);

  const low = useMemo(() => Math.min(9, ...(site?.titles ?? []).map((t) => t.mine)), [site]);
  // A movie with its own palette wears it on its own page.
  const wearing = route[0] === "film" && PALETTES[route[1]] ? route[1] : palette;
  const look = useMemo(() => theme(PALETTES[wearing], low), [wearing, low]);
  useLayoutEffect(() => applyTheme(look), [look]);
  const titles = useMemo(() => (site?.titles ?? []).filter((t) =>
    (!genre || t.genres.includes(genre)) && (!era || decade(t.year) === +era)), [site, genre, era]);
  const found = useMemo(() => {
    const q = find.trim().toLowerCase();
    return q ? titles.filter((t) => t.title.toLowerCase().includes(q)) : titles;
  }, [titles, find]);

  if (site === undefined) return <p className="band">Loading…</p>;
  if (site === null) return <><header className="band"><h1>No ratings here yet</h1><p className="lead">This copy of the site has no data. The prompt below fills it with yours.</p></header><MakeYours /></>;

  const foot = (
    <footer className="band">
      <p>Information courtesy of <a href="https://www.imdb.com">IMDb</a>. Used with permission. Casts list up to ten principal performers per movie.</p>
      <p>Posters come from Wikipedia and belong to their owners; they are shown small, to identify each movie. Portraits come from Wikimedia Commons, credited on each person's page. This is a personal, non-commercial site, not connected to any of them.</p>
    </footer>
  );
  if (route.length) return <><Page site={site} route={route} />{foot}</>;

  const genres = [...new Set(site.titles.flatMap((t) => t.genres))].sort();
  const tens = site.titles.filter((t) => t.mine === 10).sort((a, b) => a.year - b.year).map((t) => t.id);
  const eras = [...new Set(site.titles.map((t) => decade(t.year)))].sort();
  const hours = Math.round(titles.reduce((s, t) => s + (t.runtime ?? 0), 0) / 60);
  const props = { site, titles, low, open: (heading: string, ts: Title[]) => setSheet({ heading, titles: ts }) };
  const filtered = genre || era;

  return (
    <>
      <header className="band">
        <div className="top">
          <h1>{OWNER} has rated {count(site.titles.length)} movies. Every one gets a seat.</h1>
          <Palettes tens={tens} value={palette} set={(id) => { setPalette(id); savePalette(id); }} />
        </div>
        <Gallery site={site} />
        <h2>The house</h2>
        <div className="row filters">
          <label>Genre <select id="genre" value={genre} onChange={(e) => setGenre(e.target.value)}><option value="">Any</option>{genres.map((g) => <option key={g}>{g}</option>)}</select></label>
          <label>Released <select id="era" value={era} onChange={(e) => setEra(e.target.value)}><option value="">Any time</option>{eras.map((d) => <option key={d} value={d}>{d}s</option>)}</select></label>
          {filtered && <button className="plain" onClick={() => { setGenre(""); setEra(""); }}>Clear filters</button>}
        </div>
        <Auditorium titles={titles} theme={look} low={low} />
        {titles.length > 0 && <dl className="figures">
          {filtered && <div><dt>Movies that match</dt><dd>{count(titles.length)}</dd></div>}
          <div><dt>{OWNER}'s average</dt><dd>{mean(titles.map((t) => t.mine)).toFixed(1)}</dd></div>
          <div><dt>IMDb's average</dt><dd>{mean(titles.filter((t) => t.imdb).map((t) => t.imdb!)).toFixed(1)}</dd></div>
          <div><dt>Perfect 10s</dt><dd>{count(titles.filter((t) => t.mine === 10).length)}</dd></div>
          <div><dt>Hours watched</dt><dd>{count(hours)}</dd></div>
        </dl>}
      </header>
      {titles.length > 0 && <><Versus {...props} /><Regulars {...props} /><Breakdown {...props} /><Degrees {...props} /></>}
      <section className="band">
        <h2>The full list</h2>
        <div className="row"><label>Find a movie <input id="find" type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label></div>
        {found.length ? <Table titles={found} /> : <p>Nothing matches.</p>}
      </section>
      <MakeYours />
      {foot}
      <dialog ref={dialog} onClose={() => setSheet(null)} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        {sheet && <div><div className="row spread"><h2>{sheet.heading}</h2><button className="solid" onClick={() => dialog.current?.close()}>Close</button></div><Wall titles={[...sheet.titles].sort(byMine)} versus /></div>}
      </dialog>
      {tip && !sheet && <div className="tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true"><b>{tip.lines[0]}</b>{tip.lines.slice(1).map((l) => <span key={l}>{l}</span>)}</div>}
    </>
  );
}
