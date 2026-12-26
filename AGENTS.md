# Rules for agents

- **Keep `PROMPT.md` true.** The site shows it under "Make this one for yourself", and strangers paste it into
  Claude Code. Any change to the features, scripts, commands, input files, settings or hosting must update
  `PROMPT.md` and `README.md` in the same commit. Then check that a fresh clone still works by following it.
- When the owner asks to update their movies, follow `UPDATE.md`. Every step must keep working on the delta only and be safe
  to run again after stopping halfway.
- Never commit anything from `data/` or `public/data/`. This repo is public. IMDb's data may not be republished,
  and people's ratings are theirs.
- No owner-specific values in code: the owner's name and repo address live only in `src/config.ts`.
- The site is movies only for now. TV ratings stay in `data/` and the database, and are left out in
  `scripts/build-site-data.mjs`; don't add TV to the page unless asked.
- Pictures are optional everywhere: every poster and portrait needs its fallback. Portraits must keep their credit on the
  person's page. Keep `scripts/fetch-images.mjs` slow; Wikimedia blocks clients that rush.
- With no data the site must still load and show the prompt.
- The database schema is `movies`. The original owner's Supabase project is shared with other apps, so never touch
  another schema, and never run `supabase config push`, `db push` or `db reset` against it.
- No colour is written into components or CSS, apart from black and white over pictures. Everything comes from the four colours per movie in `src/palettes.json`
  through `src/theme.ts`; ratings use `seat(rating)` in every chart:
  the accent for 10s, clear steps for 9 and 8, near-twins for 6 and 7, and near-twins for 1 to 5. Counts use `--h0` to `--h5`. Run `npm run palettes` after any colour change.
- When the owner rates another movie 10, give it a palette picked from how the film looks.
