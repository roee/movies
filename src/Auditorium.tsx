import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { OWNER } from "./config";
import { Lens, Seat } from "./Lens";
import { Theme } from "./theme";
import { Title, byMine, seat as colour } from "./data";

const ORDERS: Record<string, [label: string, sort: (a: Title, b: Title) => number]> = {
  best: ["Highest rated", byMine],
  worst: ["Lowest rated", (a, b) => -byMine(a, b)],
  popular: ["Most popular on IMDb", (a, b) => (b.votes ?? 0) - (a.votes ?? 0)],
  recent: ["Rated most recently", (a, b) => b.on.localeCompare(a.on) || byMine(a, b)],
  old: ["Oldest films", (a, b) => a.year - b.year || byMine(a, b)],
  fresh: ["Newest films", (a, b) => b.year - a.year || byMine(a, b)],
};

/** Curved rows around the screen, split by two aisles, with the largest seats that fit everyone in w by h. */
function seating(n: number, w: number, h: number): { seats: Seat[]; size: number; height: number } {
  const narrow = w < 700;
  const half = narrow ? 0.35 : Math.min(0.5, Math.max(0.26, h / 1100)); // a lower room curves less
  const outer = (w / 2 - 10) / Math.sin(half);
  const fits = (h - 32 - outer * (1 - Math.cos(half))) / Math.cos(half);
  const depth = Math.max(90, Math.min(fits, narrow ? Math.min(440, outer * 0.6) : 450));
  const inner = outer - depth;
  const top = inner * Math.cos(half) - 14;
  const build = (gap: number) => {
    const seats: Seat[] = [];
    for (let r = inner; r <= outer && seats.length < n; r += gap) {
      const inRow = Math.floor((2 * half * r) / gap);
      for (let i = 0; i < inRow; i++) {
        const a = -half + ((i + 0.5) / inRow) * 2 * half;
        if (Math.abs(Math.abs(a) - half * 0.42) * r < gap * 0.55) continue;
        seats.push({ x: w / 2 + r * Math.sin(a), y: r * Math.cos(a) - top, a });
      }
    }
    return seats;
  };
  let lo = 2, hi = 26;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; build(mid).length >= n ? (lo = mid) : (hi = mid); }
  const seats = build(lo).slice(0, n);
  return { seats, size: lo, height: Math.max(0, ...seats.map((s) => s.y)) + lo + 4 };
}

export function Auditorium({ titles, theme, low, children }: { titles: Title[]; theme: Theme; low: number; children?: ReactNode }) {
  const [order, setOrder] = useState("best");
  const [picked, setPicked] = useState<string | null>(null);
  const [glass, setGlass] = useState<{ x: number; y: number; lift: number } | null>(null);
  const touch = useRef(false);
  const [[width, tall], setRoom] = useState([0, 0]);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef(new Map<string, Seat>());

  useEffect(() => {
    // The seats take whatever height is left on the first screen, keeping a line for the caption.
    const measure = () => {
      if (!box.current) return;
      const r = box.current.getBoundingClientRect();
      const w = Math.floor(r.width), h = Math.max(250, Math.floor(document.documentElement.clientHeight - r.top - scrollY - (w < 700 ? 74 : 48)));
      setRoom((old) => (old[0] === w && old[1] === h ? old : [w, h]));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(box.current!);
    addEventListener("resize", measure);
    document.fonts.ready.then(measure);
    return () => { ro.disconnect(); removeEventListener("resize", measure); };
  }, []);

  const list = useMemo(() => [...titles].sort(ORDERS[order][1]), [titles, order]);
  const room = useMemo(() => seating(list.length, width || 360, tall || 300), [list, width, tall]);
  const at = picked ? list.findIndex((t) => t.id === picked) : -1;
  const shown: Title | undefined = list[at];

  useEffect(() => {
    const el = canvas.current!;
    if (!width) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = width * dpr;
    el.height = room.height * dpr;
    const ctx = el.getContext("2d")!;
    const from = last.current;
    const still = !from.size || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const t = still ? 1 : Math.min(1, (now - start) / 600);
      const ease = 1 - (1 - t) ** 3;
      const places = new Map<string, Seat>();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, room.height);
      const seat = (title: Title, s: Seat, size: number, fill: string) => {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(-s.a);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(-size / 2, -size / 2, size, size, [size * 0.18, size * 0.18, size * 0.45, size * 0.45]);
        ctx.fill();
        ctx.restore();
        places.set(title.id, s);
      };
      list.forEach((title, i) => {
        const goal = room.seats[i];
        if (!goal) return;
        const old = from.get(title.id) ?? goal;
        const s = { x: old.x + (goal.x - old.x) * ease, y: old.y + (goal.y - old.y) * ease, a: old.a + (goal.a - old.a) * ease };
        seat(title, s, Math.max(1.5, room.size - 2), theme.ramp[title.mine]);
      });
      if (t === 1 && shown && room.seats[at]) {
        const size = Math.max(room.size * 1.5, 14);
        seat(shown, room.seats[at], size + 8, theme.ground);
        seat(shown, room.seats[at], size + 4, theme.ink);
        seat(shown, room.seats[at], size, theme.ramp[shown.mine]);
      }
      last.current = places;
      if (t < 1) frame = requestAnimationFrame(draw);
    };
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [list, room, width, at, shown, theme]);

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, near = Math.max(24, room.size) ** 2;
    room.seats.forEach((s, i) => { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < near) { near = d; best = i; } });
    touch.current = e.pointerType === "touch";
    if (best < 0) return setGlass(null);
    setPicked(list[best].id);
    setGlass({ x, y, lift: touch.current ? 125 : 0 });
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && shown) location.hash = `#/film/${shown.id}`;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 20, ArrowUp: -20 }[e.key];
    if (!step || !list.length) return;
    e.preventDefault();
    const next = Math.min(list.length - 1, Math.max(0, at + step));
    setPicked(list[next].id);
    setGlass({ ...room.seats[next], lift: 0 });
  };

  return (
    <div className="house">
      <div ref={box} className="seats">
        <canvas ref={canvas} style={{ height: room.height }} tabIndex={0} role="img"
          aria-label={`${list.length} seats, one per movie. Use the arrow keys to move between them and Enter to open one.`}
          onPointerMove={point} onPointerDown={point} onKeyDown={keys}
          onPointerLeave={() => !touch.current && setGlass(null)} onBlur={() => setGlass(null)}
          onClick={() => { if (!touch.current && glass && shown) location.hash = `#/film/${shown.id}`; }} />
        {glass && <Lens {...glass} size={room.size} seats={room.seats} list={list} focus={at} theme={theme} />}
      </div>
      <p className="now" aria-live="polite">{shown
        ? <><a href={`#/film/${shown.id}`}>{shown.title}</a> ({shown.year}). {OWNER} says {shown.mine}, IMDb says {shown.imdb?.toFixed(1) ?? "nothing yet"}.</>
        : list.length ? "Move the magnifying glass over the seats to see what's playing. Click one to open it." : "No movies match these filters."}</p>
      <div className="row under">
        <label>Front row <select id="seat-order" value={order} onChange={(e) => { setOrder(e.target.value); setPicked(null); }}>
          {Object.entries(ORDERS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select></label>
        {children}
        <div className="key" aria-label={`Seat colour is ${OWNER}'s rating`}>
          <span>{OWNER}'s rating</span>
          {Array.from({ length: 11 - low }, (_, i) => low + i).map((r) => <i key={r} style={{ background: colour(r) }}><span>{r}</span></i>)}
        </div>
      </div>
    </div>
  );
}
