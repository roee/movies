Build me my own copy of the movie statistics site at {{REPO}}, using my IMDb ratings.

What I should end up with: a site running on my computer that opens on one screen with a carousel of ten facts about my taste with the runners-up (one of my perfect 10s beside a wall of the others, my most-watched director, my boldest disagreement with IMDb and so on), each opening its own page, including full rankings of directors, actors, actresses, writers, producers, director-and-performer pairs and years, sortable by movie count, average, number of 9s and 10s, or number of 10s, with the top 3 of each; right below it, one cinema seat per movie I've rated, with a magnifying glass that shows the posters; a page for every movie and person; my scores against IMDb's, my most-watched directors, writers, producers, actors and actresses (apart or together), my strongest decade by how many of its movies I rated 9 or 10 (switchable to %), a breakdown by decade, genre, length and year rated, a "six degrees" link finder between any two actors, a searchable list, a search box on every page that finds any movie or person as I type, and a picker that re-colours the whole page after any movie I rated 10.

1. Clone the repo into a new folder and read README.md and AGENTS.md. You need Node 18 or newer.

2. Get my ratings. Ask me to sign in to IMDb myself, then open https://www.imdb.com/list/ratings and choose Actions > Export. When the file is ready at https://www.imdb.com/exports/, I'll download it. Save it as data/ratings.csv. It needs the columns Const, Your Rating and Date Rated. If you can use my browser, open the pages for me, but never ask for my password.

3. Optional: recover original rating dates. IMDb only shows when I last rated a title. If you can read my browser, open my IMDb watch history, sort it by "Date added" with the oldest first, and collect the title ids (tt...) in that order from every page. Save them one per line in data/watch-order.txt. The scripts use the order to estimate when I first rated titles I later changed. If this is awkward, skip it; everything else still works.

4. Run `npm install`, then `npm run credits`, then `npm run data`. The middle one streams about 1.4 GB from IMDb's public datasets and keeps only the rows for my titles, so tell me before you start it.

   Then run `npm run images` in the background, and `npm run data` once more when it finishes. It finds posters on Wikipedia and portraits on Wikimedia Commons, with no account needed. It goes slowly on purpose, because Wikimedia blocks clients that rush: allow one to two hours per 2,000 movies, don't speed it up or run two at once, and if it stops, run it again and it carries on. Some pictures won't exist; the site shows a coloured card or initials instead. Then run `npm run check`, which finds missing or damaged pictures and lists the movies without a poster.

5. Put my first name in src/config.ts. Leave REPO as it is unless I publish my own copy.

6. Give my 10s their colours. For each movie I rated 10 that isn't in src/palettes.json yet, pick a palette by hand from how the film actually looks: background, second background, seat colour and accent, plus a short note saying what they refer to. Match the existing entries and keep the ones already there. Run `npm run palettes` and fix anything it says is hard to read. If I have more than about 60, ask me which ones to do. The page opens in a western palette; ask me if I'd like a different default (DEFAULT_PALETTE in src/theme.ts).

7. Run `npm run dev` and look at the page. The page covers movies only. `npm run data` prints how many movies it kept and how many TV titles it left out; check that together they match the count on my IMDb ratings page, and tell me about any that are missing.

8. Then ask me whether I also want either of these, and explain what each involves:
   - A database copy: put my Supabase project ref in .env.local and run `npm run db`. It only touches a schema called "movies".
   - Putting it online: for Cloudflare Pages, create a project, set PAGES_PROJECT and SITE_URL in .env.local, and run `npm run deploy`. For any other static host, run `npm run build` and upload the dist folder. dist/_headers makes browsers keep the pictures for 30 days on Cloudflare Pages and Netlify; on another host, set the same rule there. My ratings are public once it's online, and so are the posters. Tell me that most posters are copyrighted, so I can decide whether to include them (deleting data/posters.json and running `npm run data` leaves them out).

9. Tell me how to update it later: I ask you to "update my movies", and you follow UPDATE.md, which handles only what changed since last time.

Don't commit anything in data/ or public/data/, and don't publish anything without asking me first.
