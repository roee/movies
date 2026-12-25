# Movies

Interactive statistics from the movies you've rated on IMDb: an auditorium with one seat per movie, your scores against
IMDb's, your most-watched people, breakdowns by decade and genre, and a six-degrees link finder.

## Make one for yourself

Open Claude Code and paste the contents of [PROMPT.md](PROMPT.md) (put this repo's address where it says
`{{REPO}}`). The same prompt, ready to copy, is at the bottom of the site.

To do it by hand:

1. On IMDb, open [your ratings](https://www.imdb.com/list/ratings), choose **Actions > Export**, and download
   the file from [your exports](https://www.imdb.com/exports/). Save it as `data/ratings.csv`.
2. Run:

```bash
npm install
npm run credits
npm run data
npm run dev
```

3. Change the name in `src/config.ts`, and add palettes for your own 10s to `src/palettes.json`.

`npm run credits` streams about 1.4 GB and keeps only your titles. Run it again when you add ratings.

## How it works

| Step | Reads | Writes |
| --- | --- | --- |
| `npm run credits` | `data/ratings.csv`, [IMDb's public datasets](https://developer.imdb.com/non-commercial-datasets/) | `data/titles.json`, `people.json`, `credits.json` |
| `npm run data` | everything in `data/` | `public/data/site.json`, the one file the site loads |
| `npm run db` (optional) | everything in `data/` | the `movies` schema of your Supabase project |

**Movies only.** The site shows feature films, TV movies, straight-to-video films and shorts. Series, episodes and TV
specials are still fetched and stored, but `npm run data` leaves them out. The list is `MOVIES` in
`scripts/build-site-data.mjs`.

**Colours.** The page opens in a western palette, and a picker re-colours it after any movie you rated 10 that has an
entry in `src/palettes.json`: four hand-picked colours and a note. `src/theme.ts` works out every other colour from
those four, and `npm run palettes` (also part of the build) fails if text or seat ratings would be hard to read.

**Rating dates.** IMDb shows only the date you last rated a title. If you add `data/watch-order.txt` (title ids
from your watch history, sorted by "Date added", oldest first), titles you re-rated are spotted because they sit
among older ones. Their first date is estimated from their neighbours and marked `~` on the site. IMDb does not
keep earlier scores.

**Credits.** Directors and writers are complete. Producers, actors and actresses are the principal ones IMDb
lists in its datasets: up to ten performers and usually no more than four producers per title.

**Your data stays with you.** `data/` and `public/data/` are ignored by git. A build (`npm run build`) does
include your data, so anyone who can open the finished site can see your ratings.

## Database (optional)

Copy `.env.example` to `.env.local`, fill in your project ref, then:

```bash
npx supabase login
npm run db
```

It creates `movies.titles`, `ratings`, `people` and `credits`, and is safe to run again. No browser can read
the tables; the site doesn't need them.

## Licence

The code is MIT. IMDb's data is not included and is for personal, non-commercial use only: see
[IMDb's terms](https://developer.imdb.com/non-commercial-datasets/). Information courtesy of IMDb
(https://www.imdb.com). Used with permission.
