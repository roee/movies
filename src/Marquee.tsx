import { CSSProperties, useMemo, useRef, useState } from "react";
import { Site } from "./data";
import { facts } from "./facts";
import { Face, Poster, imageUrl } from "./images";

/**
 * One fact at a time on the front card, with its neighbours fanned out behind it; clicking one brings it forward. The filling dot is the clock: when its animation ends the next fact comes in, so
 * pausing it (hover, keyboard focus, the button) pauses everything, and with reduced motion nothing moves by itself.
 */
export function Marquee({ site }: { site: Site }) {
  const cards = useMemo(() => facts(site), [site]);
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const swipe = useRef<number | null>(null);
  // How many places a card sits from the front one, going whichever way round is shorter.
  const half = Math.floor(cards.length / 2);
  const away = (i: number) => ((i - at + cards.length + half) % cards.length) - half;
  const go = (n: number) => setAt((n + cards.length) % cards.length);

  return (
    <section className={paused ? "marquee paused" : "marquee"} aria-roledescription="carousel" aria-label="Ten facts"
      onTouchStart={(e) => { swipe.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const moved = e.changedTouches[0].clientX - (swipe.current ?? 0);
        if (swipe.current !== null && Math.abs(moved) > 45) go(at + (moved < 0 ? 1 : -1));
        swipe.current = null;
      }}>
      <div className="reel">
        {cards.map((f, i) => {
          const file = f.films?.[0].poster ?? (f.people && site.people[f.people[0]][2]?.file);
          const d = away(i), place = ["on", "near", "far"][Math.abs(d)] ?? "";
          const still = (el: HTMLElement | null) => { if (el) el.inert = d !== 0; };
          return (
            <div key={f.label} className={`card ${place}${f.runners?.length ? " ranked" : ""}${f.wall ? " walled" : ""}`} style={{ "--side": Math.sign(d) } as CSSProperties}>
              {file && <img className="backdrop" src={imageUrl(file)} alt="" />}
              <a ref={still} className="lead-card" href={f.to}>
                <span className={`shot of${(f.people ?? f.films)!.length}`}>{f.people?.map((p) => <Face key={p} site={site} p={p} />)}{f.films?.map((t) => <Poster key={t.id} t={t} />)}</span>
                <span className="words">
                  <span>{f.label}</span><b>{f.title}</b><span className="detail">{f.detail}</span>
                  {f.more?.some((t) => t.poster) && <span className="extras" aria-hidden="true">{f.more.filter((t) => t.poster).map((t) => <Poster key={t.id} t={t} />)}</span>}
                </span>
              </a>
              {f.runners && f.runners.length > 0 && <ol ref={still} className="runners" start={2}>
                {f.runners.map((r, n) => (
                  <li key={r.to}><a href={r.to}>
                    <span className="runner-faces">{r.people.map((p) => <Face key={p} site={site} p={p} />)}</span>
                    <span><b>No. {n + 2}</b> {r.name}<small>{r.detail}</small></span>
                  </a></li>
                ))}
              </ol>}
              {f.wall && <div ref={still} className="wall-of">
                {f.wall.films.map((t) => <a key={t.id} href={`#/film/${t.id}`} title={t.title}><Poster t={t} /></a>)}
                <a className="all" href={f.wall.to} aria-label={`See all ${f.wall.all}`}>All {f.wall.all}</a>
              </div>}
              {d !== 0 && <button className="veil" tabIndex={-1} aria-hidden="true" onClick={() => go(i)} />}
            </div>
          );
        })}
      </div>
      <div className="controls">
        <button onClick={() => go(at - 1)} aria-label="Previous fact">←</button>
        {cards.map((f, i) => (
          <button key={f.label} className="pip" aria-label={f.label} aria-current={i === at || undefined} onClick={() => go(i)}>
            <i>{i === at && <i className="fill" onAnimationEnd={() => go(at + 1)} />}</i>
          </button>
        ))}
        <button onClick={() => go(at + 1)} aria-label="Next fact">→</button>
        <button className="hold" onClick={() => setPaused(!paused)}>{paused ? "Play" : "Pause"}</button>
      </div>
    </section>
  );
}
