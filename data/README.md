Your files go here and stay out of git:

- `ratings.csv`: your IMDb ratings export (required)
- `watch-order.txt`: title ids from your watch history, oldest first (optional)
- `new.csv`: new ratings for `npm run update`, renamed to `merged.csv` once taken in
- `changes.json`: what your ratings were before they changed. Keep it: IMDb has no copy
- `titles.json`, `people.json`, `credits.json`: written by `npm run credits`
- `posters.json`, `photos.json`, `looked.json`: written by `npm run images`
- `synced.json`, `live.json`: what the database and the published site already have
