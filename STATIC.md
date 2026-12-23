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

## Where the data comes from now

The published copy runs on a live feed. There is no server and no key: the
browser reads ESPN's public scoreboard and news services directly
(`site.api.espn.com`), which send `Access-Control-Allow-Origin: *` and need no
sign-up. `public/assets/js/live-feed.js` maps those responses into the same
shapes `lib/providers.js` produces on the server, so the pages did not change
shape. `common.js` asks the live feed first and falls back to the bundled
`assets/data.js` if it cannot be reached, and the page says which one it is on.

| | Published copy (`docs/`) | Server (`node server.js`) |
| --- | --- | --- |
| Scores | live from ESPN, polled every 40s while a match is in play | football-data.org or API-Football |
| Tables, squads, news | live from ESPN | demo data |
| Key needed | no | yes, in `.env` |
| Says so on screen | "ESPN" in the pill, time of last update in the rail | "Live" and the time of the last update |
| Offline | falls back to the bundled demo and says "Simulated" | demo data |

What is live on the published copy: scores, minutes, fixtures, results, league
tables, club squads, headlines with their opening lines, transfer stories and
ESPN video clips. What is not: player-level season stats (top scorers), line-ups
and goal scorers inside a match. Those need a licensed feed; the pages either
leave the panel out or say the feed does not carry it.

Headlines and opening lines are ESPN's. The site links out to the full report
and does not copy their article text or their photographs.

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

## Being found (search engines, share cards)

`tools/build.js` also writes `docs/sitemap.xml` and `docs/robots.txt`, and
`tools/build-pages.js` puts the search and share tags in every page's `<head>`:
title, description, canonical, Open Graph, Twitter card, the site's structured
data, a preconnect to ESPN, the icons and the manifest.

The site address lives in one constant in each of those two files
(`SITE`, or the `PITCHSIDE_SITE` environment variable). Point it at a real
domain, rebuild, and every canonical, sitemap entry and share URL follows.

Story pages, club pages and match pages are filled in by the browser, so their
title, description, canonical and structured data are set at run time in
`assets/js/seo.js`. That is deliberate: Google renders JavaScript, and only the
browser knows which story a URL is showing.

Two rules the build enforces:

- a story still carrying `"sample": true` in `data/news.json` is a demo and
  stays out of the sitemap. Set it to `false` when you publish the piece and it
  is listed on the next build.
- `/classic/` is a frozen duplicate of the first edition, so its pages carry
  `noindex` and stay out of the sitemap.

Search Console: add `https://malayaligameryt1-source.github.io/pitchside/` as a
property and verify it with the Google account that owns the site, then submit
`sitemap.xml` there. Ownership verification has to be done by the account
holder; nothing in this repository can do it for you.
