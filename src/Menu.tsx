import { KeyboardEvent, ReactNode, useEffect, useId, useRef, useState } from "react";

type Option = { value: string; text: string; note?: string; icon?: ReactNode };

/** What both controls below share: the open list, the highlighted row, and closing on a click elsewhere. */
export function useList(size: number, wide = 270) {
  const box = useRef<HTMLDivElement>(null), id = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [side, setSide] = useState("");
  const show = (start: number) => {
    const r = box.current!.getBoundingClientRect(), below = innerHeight - r.bottom;
    setSide(`${below < 300 && r.top > below ? " up" : ""}${r.left + wide > document.documentElement.clientWidth ? " end" : ""}`);
    setAt(Math.max(0, start));
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {
    const list = open && box.current?.querySelector<HTMLElement>(".options"), row = list && (list.children[at] as HTMLElement | undefined);
    if (!list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop - 6;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight + 6;
  }, [open, at]);
  const move = (n: number) => setAt(Math.min(size - 1, Math.max(0, n)));
  return { box, id, open, setOpen, at, setAt, side, show, move };
}

export function Options({ list, options, value, label, choose }: { list: ReturnType<typeof useList>; options: Option[]; value: string; label: string; choose: (o: Option) => void }) {
  return (
    <ul className={`options${list.side}`} id={list.id} role="listbox" aria-label={label}>
      {options.map((o, i) => (
        <li key={o.value} id={`${list.id}-${i}`} role="option" aria-selected={o.value === value} className={i === list.at ? "at" : undefined}
          onPointerMove={() => list.setAt(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => choose(o)}>
          {o.icon}<span>{o.text}</span>{o.note && <small>{o.note}</small>}
        </li>
      ))}
    </ul>
  );
}

/** A dropdown in the page's own colours. Works like a native one from the keyboard: arrows, Home, End, Enter, Escape and typing. */
export function Menu({ id, label, value, options, set }: { id: string; label: string; value: string; options: Option[]; set: (v: string) => void }) {
  const list = useList(options.length), typed = useRef({ text: "", when: 0 });
  const now = options.findIndex((o) => o.value === value);
  const choose = (o: Option) => { set(o.value); list.setOpen(false); };
  const keys = (e: KeyboardEvent) => {
    const step = ({ ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8, Home: -1e9, End: 1e9 } as Record<string, number>)[e.key];
    if (e.key === "Escape" || e.key === "Tab") { list.setOpen(false); return; }
    if (step) { e.preventDefault(); if (list.open) list.move(list.at + step); else list.show(now); return; }
    if (e.key === "Enter" || (e.key === " " && Date.now() - typed.current.when > 700)) { e.preventDefault(); if (list.open) choose(options[list.at]); else list.show(now); return; }
    if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    typed.current = { text: (Date.now() - typed.current.when > 700 ? "" : typed.current.text) + e.key.toLowerCase(), when: Date.now() };
    const hit = options.findIndex((o) => o.text.toLowerCase().startsWith(typed.current.text));
    if (hit >= 0) { if (list.open) list.setAt(hit); else list.show(hit); }
  };
  return (
    <div ref={list.box} className="menu">
      <button id={id} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={list.open} aria-controls={list.id} aria-label={`${label}: ${options[now]?.text}`}
        aria-activedescendant={list.open ? `${list.id}-${list.at}` : undefined} onClick={() => (list.open ? list.setOpen(false) : list.show(now))} onKeyDown={keys} onBlur={() => list.setOpen(false)}>
        <span><small>{label}</small><b>{options[now]?.text}</b></span>
        <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {list.open && <Options list={list} options={options} value={value} label={label} choose={choose} />}
    </div>
  );
}

/** A text box that suggests matches as you type. */
export function Suggest({ id, label, value, find, set }: { id: string; label: string; value: string; find: (text: string) => Option[]; set: (v: string) => void }) {
  // Until something is typed, the list offers the usual suggestions rather than matches for the name already there.
  const [typing, setTyping] = useState(false);
  const options = find(typing ? value : ""), list = useList(options.length);
  const choose = (o: Option) => { set(o.text); setTyping(false); list.setOpen(false); };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (list.open) list.move(list.at + (e.key === "ArrowDown" ? 1 : -1)); else list.show(0); }
    else if (e.key === "Enter" && list.open && options[list.at]) { e.preventDefault(); choose(options[list.at]); }
    else if (e.key === "Escape") list.setOpen(false);
  };
  return (
    <div ref={list.box} className="menu suggest">
      <label htmlFor={id}><small>{label}</small></label>
      <input id={id} value={value} autoComplete="off" spellCheck={false} role="combobox" aria-autocomplete="list" aria-expanded={list.open} aria-controls={list.id}
        aria-activedescendant={list.open && options.length ? `${list.id}-${list.at}` : undefined}
        onFocus={(e) => e.target.select()} onClick={() => { if (!list.open) list.show(0); }} onKeyDown={keys}
        onBlur={() => { list.setOpen(false); setTyping(false); }} onChange={(e) => { set(e.target.value); setTyping(true); list.show(0); }} />
      {list.open && options.length > 0 && <Options list={list} options={options} value={value} label={label} choose={choose} />}
    </div>
  );
}
