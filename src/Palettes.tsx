import { useRef } from "react";
import { DEFAULT_PALETTE, PALETTES, Theme, theme } from "./theme";
import { OWNER } from "./config";

const skins = new Map<string, Theme>(Object.entries(PALETTES).map(([id, p]) => [id, theme(p, 3)]));

/** Lets a visitor re-colour the page after any movie the owner rated 10. */
export function Palettes({ tens, value, set }: { tens: string[]; value: string; set: (id: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = [...new Set([DEFAULT_PALETTE, ...tens])].filter((id) => PALETTES[id]);
  const choose = (id: string) => { set(id); dialog.current?.close(); };
  const shuffle = () => { const rest = ids.filter((id) => id !== value); if (rest.length) choose(rest[Math.floor(Math.random() * rest.length)]); };
  const [name, , , , , note] = PALETTES[value];
  return (
    <>
      <button className="skin" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
        <span className="strip" aria-hidden="true">{["ground", "band", "bar", "accent"].map((c) => <i key={c} style={{ background: `var(--${c})` }} />)}</span>
        <span><small>Colours from</small><b>{name}</b></span>
      </button>
      <dialog ref={dialog} className="skins" aria-labelledby="skins-title" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <div>
          <div className="row spread"><h2 id="skins-title">Pick a movie, wear its colours</h2><button className="solid" onClick={() => dialog.current?.close()}>Close</button></div>
          <p>Colours from the movies {OWNER} rated 10{!tens.includes(DEFAULT_PALETTE) && ", plus the house western"}. Now showing: {note.charAt(0).toLowerCase() + note.slice(1)}.</p>
          <div className="row"><button className="solid" onClick={shuffle}>Surprise me</button></div>
          <div className="posters">
            {ids.map((id) => {
              const t = skins.get(id)!, [title, , , , , why] = PALETTES[id];
              return (
                <button key={id} aria-pressed={id === value} onClick={() => choose(id)} style={{ background: `linear-gradient(${t.ground} calc(100% - 48px), ${t.band} 0)`, color: t.ink }}>
                  <b>{title}</b><span>{why}</span>
                  <span className="seats-mini" aria-hidden="true">{[4, 6, 8, 10].map((r) => <i key={r} style={{ background: t.ramp[r] }} />)}<i style={{ background: t.accent }} /></span>
                </button>
              );
            })}
          </div>
        </div>
      </dialog>
    </>
  );
}
