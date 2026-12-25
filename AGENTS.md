# Rules for agents

- **Keep `PROMPT.md` true.** The site shows it under "Make this one for yourself", and strangers paste it into
  Claude Code. Any change to the features, scripts, commands, input files, settings or hosting must update
  `PROMPT.md` and `README.md` in the same commit. Then check that a fresh clone still works by following it.
- Never commit anything from `data/` or `public/data/`. This repo is public. IMDb's data may not be republished,
  and people's ratings are theirs.
- No owner-specific values in code: the owner's name and repo address live only in `src/config.ts`.
- The site is movies only for now. TV ratings stay in `data/` and the database, and are left out in
  `scripts/build-site-data.mjs`; don't add TV to the page unless asked.
- With no data the site must still load and show the prompt.
- The database schema is `movies`. The original owner's Supabase project is shared with other apps, so never touch
  another schema, and never run `supabase config push`, `db push` or `db reset` against it.
- Rating colours come from `RAMP` in `src/data.ts`; every chart uses the same scale.
