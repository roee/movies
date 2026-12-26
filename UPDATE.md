# Updating the site

Only what changed is fetched, stored and uploaded. For an agent asked to "update my movies":

1. **Read the newest ratings.** Ask the owner to be signed in to IMDb in the browser, then open
   `https://www.imdb.com/list/ratings/?sort=date_added%2Cdesc` (newest first, 250 to a page). Never ask for a password.
   Each `.ipc-metadata-list-summary-item` row has the title id in its link, the owner's score in
   `.ipc-rating-star--currentUser .ipc-rating-star--rating`, and "Rated on …". A changed rating gets a new date, so it is at the top too.
   Stop once ten rows in a row match `data/ratings.csv`; go to the next page only if that hasn't happened.
2. **Save the rows that differ** as `data/new.csv` with the columns `Const,Your Rating,Date Rated,Title` (dates as `2026-12-24`).
   If there are none, say so and skip to step 5.
   Without a browser, use the whole export from IMDb instead (**Actions > Export**), saved under the same name.
3. **Run `npm run update`.** Add `--refresh` to update IMDb's own averages too, or `--full` if the file is the whole export and
   titles missing from it should be removed. If it stops, run it again: it carries on.
4. **New 10s need a palette.** The run names any without one. Pick four colours from how the film looks, add them to
   `src/palettes.json`, and run `npm run palettes`.
5. **Look at it** with `npm run dev`, tell the owner what is new, and run `npm run deploy` only if they asked for it to go online.

What each step skips:

| Step | Only handles |
| --- | --- |
| Ratings | new or changed rows; the old score and date go to `data/changes.json` |
| `npm run credits` | titles not in `data/` yet, dropping each IMDb file once they are found |
| `npm run images` | pictures never looked for, or damaged on disk (`--retry` looks again for the ones not found) |
| `npm run check` | nothing: it tests every saved picture. With `--live`, the published pictures not yet seen there |
| `npm run db` | rows that differ from the last sync |
| `npm run deploy` | files Cloudflare doesn't have |
