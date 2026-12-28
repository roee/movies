import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { Site, Title, byMine, plural } from "./data";
import { Face, Poster } from "./images";
import { Options, useList } from "./Menu";

/** Lower case, with accents and punctuation dropped, so "amelie" finds Amélie and "dr strangelove" finds Dr. Strangelove. */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const JOBS = [["director", "Director"], ["actor", "Actor"], ["actress", "Actress"], ["writer", "Writer"], ["producer", "Producer"]] as const;

type Entry = { key: string; to: string; weight: number; film?: Title; person?: number; note: string };

function index({ titles, people }: Site): Entry[] {
  const seen = new Map<number, { films: Set<string>; jobs: Map<string, number> }>();
  for (const t of titles) for (const [role, job] of JOBS) for (const p of t[role]) {
    const had = seen.get(p) ?? { films: new Set(), jobs: new Map() };
    had.films.add(t.id);
    had.jobs.set(job, (had.jobs.get(job) ?? 0) + 1);
    seen.set(p, had);
  }
  return [
    ...[...titles].sort(byMine).map((t) => ({ key: plain(t.title), to: `#/film/${t.id}`, weight: t.votes ?? 0, film: t, note: String(t.year) })),
    ...[...seen].map(([p, { films, jobs }]) => ({
      key: plain(people[p][1]), to: `#/person/${people[p][0]}`, weight: films.size, person: p,
      note: `${[...jobs].sort((a, b) => b[1] - a[1])[0][0]}, ${plural(films.size, "movie")}`,
    })),
  ];
}

/** 0 the whole name, 1 its start (or, for people, a surname; "The" and "A" don't count in titles), 2 the start of a later word, 3 every word typed starts some word, 4 anywhere, 9 no match. */
function fit({ key, film }: Entry, q: string) {
  const bare = film ? key.replace(/^(the|an?) /, "") : key;
  if (key === q || bare === q) return 0;
  if (key.startsWith(q) || bare.startsWith(q)) return 1;
  if (key.includes(` ${q}`)) return film ? 2 : 1;
  const words = ` ${key}`;
  if (q.split(" ").every((w) => words.includes(` ${w}`))) return 3;
  return q.length > 2 && key.includes(q) ? 4 : 9;
}

function matches(entries: Entry[], text: string) {
  const q = plain(text);
  if (!q) return [];
  const hits = entries.map((e) => ({ e, how: fit(e, q) })).filter((h) => h.how < 9).sort((a, b) => a.how - b.how || b.e.weight - a.e.weight);
  // Up to six of each kind, whichever kind fits better first; matches in the middle of a word come after all the rest.
  const films = hits.filter((h) => h.e.film).slice(0, 6), folk = hits.filter((h) => !h.e.film).slice(0, 6);
  const all = (folk[0]?.how ?? 9) < (films[0]?.how ?? 9) ? [...folk, ...films] : [...films, ...folk];
  return [...all.filter((h) => h.how < 4), ...all.filter((h) => h.how === 4)].map((h) => h.e);
}

/** One box for every movie and person; choosing a match opens its page. Pressing / anywhere jumps to it. */
export function Search({ site }: { site: Site }) {
  const [text, setText] = useState("");
  const entries = useMemo(() => index(site), [site]);
  const hits = useMemo(() => matches(entries, text), [entries, text]);
  const options = hits.map((e) => ({
    value: e.to, text: e.film ? e.film.title : site.people[e.person!][1], note: e.note,
    icon: <span className="pic">{e.film ? <Poster t={e.film} /> : <Face site={site} p={e.person!} />}</span>,
  }));
  const list = useList(options.length, 410), input = useRef<HTMLInputElement>(null);
  const choose = (o: { value: string }) => { setText(""); list.setOpen(false); input.current?.blur(); location.hash = o.value; };
  useEffect(() => {
    const jump = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.("input, textarea, dialog, [role=combobox]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    addEventListener("keydown", jump);
    return () => removeEventListener("keydown", jump);
  }, []);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (list.open) list.move(list.at + (e.key === "ArrowDown" ? 1 : -1)); else if (text) list.show(0); }
    else if (e.key === "Enter" && options[list.at]) { e.preventDefault(); choose(options[list.at]); }
    else if (e.key === "Escape") { if (list.open) list.setOpen(false); else setText(""); }
  };
  return (
    <div ref={list.box} className="menu search" role="search">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m13 13 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      <input ref={input} id="search" value={text} placeholder="Movie or person" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" role="combobox" aria-label="Search for a movie or person"
        aria-autocomplete="list" aria-expanded={list.open && options.length > 0} aria-controls={list.id} aria-activedescendant={list.open && options.length ? `${list.id}-${list.at}` : undefined}
        onClick={() => { if (text) list.show(list.at); }} onKeyDown={keys} onBlur={() => list.setOpen(false)}
        onChange={(e) => { setText(e.target.value); if (e.target.value.trim()) list.show(0); else list.setOpen(false); }} />
      {list.open && (options.length > 0
        ? <Options list={list} options={options} value="" label="Matches" choose={choose} />
        : <p className={`options none${list.side}`} role="status">No movie or person here by that name.</p>)}
    </div>
  );
}
