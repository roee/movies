// Fails if any palette in src/palettes.json would make text or seat ratings hard to read.
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

const root = new URL("..", import.meta.url);
const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL("src/theme.ts", root))], bundle: true, format: "esm", write: false });
const { PALETTES, contrast, lab, theme } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
const apart = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

let bad = 0;
for (const [id, p] of Object.entries(PALETTES)) {
  const why = [];
  const need = (what, got, least) => got < least && why.push(`${what} ${got.toFixed(2)}, needs ${least}`);
  if (p.length !== 6 || !p.slice(1, 5).every((c) => /^#[0-9a-f]{6}$/.test(c))) why.push("must be [name, four #rrggbb colours, note]");
  else for (const min of [1, 3]) {
    const t = theme(p, min);
    for (const [n, bg] of [["ground", t.ground], ["band", t.band], ["dialog", t.sheet]]) {
      need(`text on ${n}`, contrast(t.ink, bg), 7);
      need(`soft text on ${n}`, contrast(t.soft, bg), 4.5);
      need(`accent on ${n}`, contrast(t.accent, bg), n === "ground" ? 3 : 1.8);
      need(`lowest seat on ${n}`, apart(t.ramp[min], bg), 0.055);
    }
    need("text on accent", contrast(t.onAccent, t.accent), 4.5);
    need("text on white", contrast(t.onPaper, t.paper), 7);
    for (let r = min; r <= 10; r++) {
      need(`text on seat ${r}`, contrast(t.onRamp[r], t.ramp[r]), 4);
      if (r < 10) need(`10s against seat ${r}`, apart(t.accent, t.ramp[r]), 0.1);
      // 6 and 7 are meant to look alike, and so are 1 to 5. Every other step has to show.
      if (r > min && [6, 8, 9].includes(r)) need(`seats ${r - 1} and ${r}`, apart(t.ramp[r], t.ramp[r - 1]), r === 6 ? 0.07 : 0.1);
    }
  }
  if (why.length) { bad++; console.log(`${id} ${p[0]}\n  ${[...new Set(why)].join("\n  ")}`); }
}
console.log(`${Object.keys(PALETTES).length - bad} of ${Object.keys(PALETTES).length} palettes pass`);
process.exit(bad ? 1 : 0);
