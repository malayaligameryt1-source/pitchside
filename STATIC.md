# Static build (GitHub Pages)

The public copy of the site is served from the `docs/` folder on `main`
(Settings -> Pages -> Deploy from a branch -> `main` / `/docs`).

`docs/` is generated. Do not edit it by hand; run:

```bash
node tools/build-pages.js   # public/*.html from site/pages
node tools/build.js         # docs/
```

What the static build contains:

- the nine pages from `public/`, with relative links (so it works from a
  subfolder like `/pitchside/`)
- `assets/` copied as-is
- `assets/data.js`, the demo data bundle: matches, tables, scorers and the team
  index, taken from `data/sample.json` at build time
- `data/*.json` copied as-is, so the news, transfer and highlight files the
  pages fetch are the same files the server version serves

`assets/js/common.js` has one `api()` function. On the server it calls
`/api/*`. In the static build there is no server, so it answers from
`window.PITCHSIDE_DATA` (written by `assets/data.js`) instead. Pages never know
the difference, and nothing in `docs/` needs a key.

## The original edition (`/classic/`)

The first version of the site is archived at `/classic/` and is served from
`docs/classic/`. It is a frozen copy: its own `assets/`, its own `data/`
including `static-api.json`, and it is not rebuilt or rewritten by
`tools/build.js` beyond being copied from `site/classic/`.

To change it, edit `site/classic/` and rebuild. A slim strip at the top of each
classic page links back to the current site, and the footer of every current
page links to the classic one. Nothing else in the classic files was modified.

## The live-data split

| | Static copy (`docs/`) | Server (`node server.js`) |
| --- | --- | --- |
| Scores | demo data, minutes simulated in the browser | football-data.org or API-Football |
| Refresh | every 12s, locally | every 45s (live) / 15s on the API-Football adapter |
| Key needed | no | yes, in `.env` |
| Says so on screen | "Demo live" and "Simulated" | "Live" and the time of the last update |

The static copy cannot hold a key, and no key is ever committed. Real scores
need the server version: `node server.js` locally, or a Node host such as
Render with `FOOTBALL_DATA_KEY` set in its environment.

## Rebuilding after an edit

```bash
node tools/seed.js          # regenerate the demo data (dates slide to today)
node tools/seed-news.js     # add the demo stories if they are missing
node tools/seed-extra.js    # transfers and highlights
node tools/build-pages.js   # public/ pages
node tools/build.js         # docs/
git add -A && git commit -m "Rebuild the site" && git push
```

Pages republishes `docs/` about a minute after the push.
