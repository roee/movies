import { useEffect, useReducer, useRef } from "react";
import { imageUrl } from "./images";
import { Title } from "./data";
import { Theme } from "./theme";

export type Seat = { x: number; y: number; a: number };
const pictures = new Map<string, HTMLImageElement>();

/** The magnifying glass: the seats around one point, enlarged until each is a poster. */
export function Lens({ x, y, lift, size, seats, list, focus, theme }: { x: number; y: number; lift: number; size: number; seats: Seat[]; list: Title[]; focus: number; theme: Theme }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, redraw] = useReducer((n: number) => n + 1, 0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const across = lift ? 230 : 320, cell = lift ? 92 : 112;

  useEffect(() => {
    const el = canvas.current!, dpr = window.devicePixelRatio || 1, zoom = cell / size, mid = across / 2;
    el.width = el.height = across * dpr;
    const ctx = el.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = theme.ground;
    ctx.fillRect(0, 0, across, across);
    const near = seats.map((s, i) => ({ s, i, dx: (s.x - x) * zoom, dy: (s.y - y) * zoom })).filter(({ i, dx, dy }) => list[i] && Math.hypot(dx, dy) < mid + cell);
    near.sort((a, b) => +(a.i === focus) - +(b.i === focus));
    for (const { s, i, dx, dy } of near) {
      const t = list[i], big = i === focus ? 1.14 : 1, w = cell * 0.62 * big, h = cell * 0.93 * big;
      ctx.save();
      ctx.translate(mid + dx, mid + dy);
      ctx.rotate(-s.a);
      if (i === focus) { ctx.fillStyle = theme.accent; ctx.beginPath(); ctx.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 7); ctx.fill(); }
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 4); ctx.clip();
      ctx.fillStyle = theme.ramp[t.mine]; ctx.fillRect(-w / 2, -h / 2, w, h);
      let img = t.poster ? pictures.get(t.id) : undefined;
      if (t.poster && !img) {
        img = new Image();
        img.onload = () => alive.current && redraw();
        img.src = imageUrl(t.poster);
        pictures.set(t.id, img);
      }
      if (img?.complete && img.naturalWidth) {
        const fit = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * fit, ih = img.naturalHeight * fit;
        ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
      } else {
        ctx.fillStyle = theme.onRamp[t.mine]; ctx.font = "600 11px Figtree, sans-serif"; ctx.textAlign = "center";
        t.title.split(" ").slice(0, 5).forEach((word, n) => ctx.fillText(word, 0, -h / 2 + 18 + n * 13, w - 6));
      }
      ctx.restore();
    }
  }, [x, y, size, seats, list, focus, theme, across, cell, loaded]);

  return <div className="lens" style={{ left: x, top: y - lift, width: across, height: across }} aria-hidden="true"><canvas ref={canvas} /></div>;
}
