# Pitchside

A football paper for the screen: news, live scores, league tables, transfers and
highlights, set like a printed sports page. Plain HTML, CSS and JavaScript, plus
a small Node server for the live data.

No framework, no build tool, no webfonts. Pictures are file photographs
(WebP, three sizes each), printed grayscale into the newsprint on the paper
theme and shown in colour at night. They are not match photographs of the
teams we cover, and every one is captioned that way; photographers and
licences are listed on `credits.html` and in `public/assets/js/photos.js`.

## The pages

| Page | What it does |
| --- | --- |
| `index.html` | front page: lead story, live rail, day in numbers, table snapshot, top scorers, transfer wire, video |
| `matches.html` | every match, filtered by league and by state (live / today / upcoming / results) |
| `tables.html` | six league tables with promotion and relegation banding, plus the top scorers per league |
| `team.html?t=slug` | one club: position, form, next fixtures, results, key players |
| `match.html?id=` | one match: scoreboard, kick-off countdown, where both clubs sit |
| `article.html?id=` | a story, with a reading progress line and what to read next |
| `transfers.html` | the wire, filtered by league and by how far along the deal is |
| `highlights.html` | video cards, filtered by competition, all linking to the official upload |
| `search.html` | instant search across every story |

Shared behaviour: a live rail under the masthead, a favourite club (star it on
any team page, the front page then shows it), and a night edition that covers
every page. The theme follows the system on a first visit and is remembered
after that; the favourite is remembered too. Both live in `localStorage`.

## Run it

```bash
node server.js        # http://localhost:3000
```

Node 18 or newer. Nothing to install. With no key the server falls back to the
bundled demo data, exactly like the static copy.

To rebuild the published copy in `docs/`:

```bash
node tools/build-pages.js   # public/*.html from the fragments in site/pages
node tools/build.js         # docs/, with assets/data.js and .nojekyll
```

## Where the data comes from

The published copy on GitHub Pages has no server, so it reads ESPN's public
scoreboard and news services straight from the browser: scores, minutes,
fixtures, results, league tables, squads and headlines, refreshed every 40
seconds while a match is in play. No key, no sign-up, nothing secret in the
repository. `public/assets/js/live-feed.js` does the mapping and
`common.js` falls back to the bundled demo copy in `assets/data.js` when the
feed cannot be reached, saying so on screen.

Headlines and opening lines are ESPN's and link out to the full report; the
site does not republish their articles or their pictures. ESPN's feed is a
public, unofficial feed, not a licensed data service.

The server version (`node server.js`) still takes a key in `.env` and uses
football-data.org or API-Football.

## What live data actually costs (checked 23 December 2026)

Prices and latency below are from each provider's own pages, read on that date.
Prices change; check before you pay.

| Provider | Cheapest paid plan | What it gives | Live latency | Big five? | ISL? |
| --- | --- | --- | --- | --- | --- |
| football-data.org | **€12/mo** | 12 competitions, live scores, 20 calls/min | "Live scores" on paid; the free tier is delayed and the provider does not publish by how much | yes | no |
| API-Football | **$16/mo** (Pro) | 1,250+ competitions, 7,500 calls/day | fixtures and events updated **every 15 seconds**, stated by the provider and true on the free plan too | yes | yes |
| Sportmonks | **€29/mo** (Starter) | 5 leagues of your choice, 2,000 calls/hour | livescores endpoint with a 10-second lookback; the docs suggest polling every 5-8s | yes, but 5 leagues leaves no room for ISL | yes, if you pick it |
| TheSportsDB | **$9/mo** | 100 calls/min, V2 API | **2-minute** livescores | yes | partial |
| Sportradar | quote | everything | near-instant | yes | yes |

Two things that decide it:

1. **Nothing free is real time.** football-data.org's free plan says only "Scores
   delayed". Independent measurement (a public test on a Serie A matchday in May
   2026) put goals about six minutes behind, with kick-off transitions nearly
   immediate. Our own 45-second cache adds up to another 45 seconds on top. So
   the free path is "delayed", not "a few minutes, guaranteed".
2. **The cheapest genuinely near-real-time feed is API-Football at $16/month.**
   15-second updates, 7,500 calls a day (one call every 11.5 seconds, all day),
   and it covers the ISL, which football-data.org does not. TheSportsDB is $9 but
   its livescores are two minutes old, which is worse than a delayed feed for a
   scoreboard.

What this site does by default: **football-data.org free tier**, because it costs
nothing and the fixture, table and result data is good. The UI never calls the
score live; it shows the time of the last update and says the feed is delayed.
If exact scores matter, set `PROVIDER=api-football` with a Pro key, or pay
football-data.org €12 for its live tier.

## Editing content

Everything is a JSON file in `data/`. Edit, save, refresh.

- **Articles**: `data/news.json`. `id` becomes the URL, `competition` drives the
  badge, `cover` is `cover-1`..`cover-6` (CSS plates), `body` is one string per
  paragraph. Set `"sample": false` on real stories so the Demo tag disappears.
- **Transfers**: `data/transfers.json`. `league` is the filter key; `status` is
  `done`, `advanced`, `rumour` or `failed`.
- **Highlights**: `data/highlights.json`. Put a YouTube id in `videoId` for a real
  thumbnail, or leave it empty to link to the channel.

Demo data is generated, not typed: `node tools/seed.js` writes `data/sample.json`
with tables whose points, goal difference and form all agree with each other, and
dates slid to the day you build. `node tools/seed-news.js` and
`node tools/seed-extra.js` add the demo stories, transfers and clips.

## Structure

```
server.js              static files + /api routes
lib/providers.js       football-data.org and API-Football adapters, one shape
data/                  content, and sample.json for the demo
site/pages/            page bodies; the shell lives in tools/build-pages.js
public/                generated pages, CSS, JS
tools/                 seed and build scripts
docs/                  the static build GitHub Pages serves
```

`public/assets/js/common.js` has one `api()` function. With a server it calls
`/api/*`; in `docs/` it answers from `window.PITCHSIDE_DATA`, written by
`assets/data.js`. Pages never know which.

API routes: `/api/status`, `/api/matches?view=live|today|upcoming|recent`,
`/api/match/:id`, `/api/standings?competition=PL`, `/api/scorers?competition=PL`.
Responses are cached in memory (live 45s, standings and scorers 10 min) so one
upstream call serves every visitor.

## Accessibility

Skip link, visible focus rings, `aria-pressed` on every filter, `aria-selected`
on the tabs, keyboard-operable throughout, and `prefers-reduced-motion` turns off
the reveal animations, the pulsing live dot and the goal flash. Tables use real
`<th scope>` headers.

## Publishing

- **GitHub Pages**: `docs/` on `main`, relative links, no Jekyll (`.nojekyll`).
  See `STATIC.md`.
- **Render / Fly / Railway**: `node server.js`, with `FOOTBALL_DATA_KEY` in the
  environment. That is the only version that can show real scores.
