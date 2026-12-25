import palettes from "./palettes.json";

/** [name, ground, band, seat, accent, note]. Every other colour on the page is worked out from these four. */
export type Palette = [name: string, ground: string, band: string, seat: string, accent: string, note: string];
export const PALETTES = palettes as unknown as Record<string, Palette>;
export const DEFAULT_PALETTE = "tt0064116"; // Once Upon a Time in the West

type Lab = [number, number, number];
const linear = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
export function lab(hex: string): Lab {
  const [r, g, b] = linear(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function hex([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return "#" + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => Math.min(1, Math.max(0, c)))
    .map((c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("");
}
export const mix = (a: string, b: string, t: number) => { const x = lab(a), y = lab(b); return hex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as Lab); };
export function contrast(a: string, b: string) {
  const lum = (h: string) => { const [r, g, bl] = linear(h); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** How far a rating sits between the background (0) and the boldest seat (1): 1 to 5 huddle, 6 and 7 pair up, 8 and 9 stand apart.
 * Dark shades are harder to tell apart, so on light palettes everything below 9 stays paler. */
const step = (r: number, min: number, light: boolean) => {
  const [eight, seven, six, five] = light ? [0.54, 0.33, 0.28, 0.11] : [0.7, 0.44, 0.38, 0.14];
  return r >= 9 ? 1 : r === 8 ? eight : r === 7 ? seven : r === 6 ? six : (five * Math.max(0, r - min)) / Math.max(1, 5 - min);
};

/** ramp[rating] colours the seats, with the accent kept for 10s. heat[0 to 5] is an even scale for counts, not ratings. */
export function theme([, ground, band, seat, accent]: Palette, min = 1) {
  const light = lab(ground)[0] > lab(seat)[0];
  const end = light ? "#000000" : "#ffffff";
  const ink = mix(seat, end, light ? 0.72 : 0.86);
  const base = light ? Math.min(lab(ground)[0], lab(band)[0]) - 0.07 : Math.max(lab(ground)[0], lab(band)[0]) + 0.06;
  const top = lab(ink), mid = lab(seat), from = lab(band);
  const shade = (t: number) => {
    const L = base + (top[0] - base) * t;
    const upper = (L - mid[0]) / (top[0] - mid[0]);
    const [p, q, k] = upper > 0 ? [mid, top, upper] : [from, mid, (L - from[0]) / (mid[0] - from[0])];
    return hex([L, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]);
  };
  const ramp = Array.from({ length: 11 }, (_, r) => (r === 10 ? accent : shade(step(r, min, light))));
  const heat = [0, 0.2, 0.4, 0.6, 0.8, 1].map(shade);
  const on = (bg: string) => { const dark = light ? ink : mix(ground, "#000000", 0.35), pale = light ? "#ffffff" : ink; return contrast(bg, dark) > contrast(bg, pale) ? dark : pale; };
  return {
    light, ground, band, accent, ink, ramp, heat,
    soft: mix(ink, band, 0.2), field: mix(ground, light ? "#ffffff" : "#000000", 0.4), sheet: mix(ground, band, 0.4),
    bar: seat, onAccent: on(accent), onRamp: ramp.map(on),
    paper: "#ffffff", onPaper: light ? ink : mix(ground, "#000000", 0.2),
  };
}
export type Theme = ReturnType<typeof theme>;

export function applyTheme(t: Theme) {
  const root = document.documentElement;
  const vars: Record<string, string> = { ground: t.ground, band: t.band, accent: t.accent, ink: t.ink, soft: t.soft, field: t.field, sheet: t.sheet, bar: t.bar, "on-accent": t.onAccent, paper: t.paper, "on-paper": t.onPaper };
  t.ramp.forEach((c, i) => { vars[`r${i}`] = c; vars[`t${i}`] = t.onRamp[i]; });
  t.heat.forEach((c, i) => { vars[`h${i}`] = c; });
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(`--${k}`, v);
  root.style.colorScheme = t.light ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.ground);
}

const KEY = "movies-palette";
export const savedPalette = () => { try { const id = localStorage.getItem(KEY); return id && PALETTES[id] ? id : DEFAULT_PALETTE; } catch { return DEFAULT_PALETTE; } };
export const savePalette = (id: string) => { try { localStorage.setItem(KEY, id); } catch { /* private window: the choice lasts until reload */ } };
