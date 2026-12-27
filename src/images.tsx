import { useEffect, useRef, useState } from "react";
import { OWNER } from "./config";
import { Site, Title, seat } from "./data";

export const imageUrl = (file: string) => `${import.meta.env.BASE_URL}data/img/${file}`;

/** The address of a picture that is tried once more, a moment later, before giving up on it. */
function usePicture(file?: string) {
  const [tries, setTries] = useState(0);
  const again = useRef(0);
  useEffect(() => () => clearTimeout(again.current), []);
  const onError = () => { if (tries) setTries(2); else again.current = window.setTimeout(() => setTries(1), 1500); };
  return { src: file && tries < 2 ? imageUrl(file) + (tries ? "?again" : "") : undefined, onError };
}

/** A poster, or the title on a seat-coloured card when there is no picture. */
export function Poster({ t }: { t: Title }) {
  const { src, onError } = usePicture(t.poster);
  return src
    ? <img className={t.wide ? "poster wide" : "poster"} src={src} alt={`Poster for ${t.title}`} loading="lazy" onError={onError} />
    : <span className="poster blank" style={{ background: seat(t.mine), color: `var(--t${t.mine})` }}>{t.title}</span>;
}

/** A portrait, or initials when there is no free photo. */
export function Face({ site, p }: { site: Site; p: number }) {
  const [, name, photo] = site.people[p];
  const { src, onError } = usePicture(photo?.file);
  return src
    ? <img className="face" src={src} alt="" loading="lazy" onError={onError} />
    : <span className="face blank" aria-hidden="true">{name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}</span>;
}

/** Posters that open their movie's page, a screenful at a time. */
export function Wall({ titles, versus }: { titles: Title[]; versus?: boolean }) {
  const [shown, setShown] = useState(titles.length <= 72 ? 72 : 48);
  return (
    <>
      <ul className="wall">
        {titles.slice(0, shown).map((t) => (
          <li key={t.id}><a href={`#/film/${t.id}`}>
            <Poster t={t} />
            <b className="badge" style={{ background: seat(t.mine), color: `var(--t${t.mine})` }} aria-label={`${OWNER} rated it ${t.mine}`}>{t.mine}</b>
            <span>{t.title}</span><small>{t.year}{versus && t.imdb !== null && `, IMDb ${t.imdb.toFixed(1)}`}</small>
          </a></li>
        ))}
      </ul>
      {titles.length > shown && <button className="solid" onClick={() => setShown(shown + 96)}>Show more of {titles.length}</button>}
    </>
  );
}

export function Faces({ site, people }: { site: Site; people: [p: number, note: string][] }) {
  return (
    <ul className="faces">
      {people.map(([p, note]) => <li key={p}><a href={`#/person/${site.people[p][0]}`}><Face site={site} p={p} /><b>{site.people[p][1]}</b><small>{note}</small></a></li>)}
    </ul>
  );
}
