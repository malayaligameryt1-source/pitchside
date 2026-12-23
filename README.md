# Pitchside

A football news site: news, transfers, live scores, fixtures and highlights.
Plain HTML, CSS and JavaScript, plus one small Node server. No build step, no
framework, no `npm install`.

```
football-site/
├── server.js              the whole server: static files + 4 API routes
├── lib/providers.js       talks to football-data.org and API-Football
├── data/                  <- YOU EDIT THESE THREE FILES
│   ├── news.json          articles
│   ├── transfers.json     transfer rows
│   ├── highlights.json    links to official YouTube videos
│   └── sample.json        demo matches, used until you add an API key
├── public/
│   ├── index.html         home feed
│   ├── matches.html       live scores, today, upcoming, results
│   ├── match.html         one match
│   ├── article.html       one article
│   ├── transfers.html     transfer list
│   ├── highlights.html    highlight cards
│   └── assets/
│       ├── css/style.css  all styling
│       ├── js/common.js   shared helpers
│       └── js/*.js        one small script per page
├── .env.example           copy to .env and add your key
├── README.md              this file
└── GUIDE.md               step-by-step guide, no jargon
```

## Run it

```bash
node server.js
```

Open http://localhost:3000

Node 18 or newer. Nothing to install.

## Why there is a server at all

The site would work as pure static files, but two problems come with calling the
football API straight from the browser:

1. **Your API key would be public.** Anyone could open DevTools and copy it.
2. **Free tiers are rate limited.** football-data.org allows 10 calls a minute.
   Ten visitors would burn that instantly.

`server.js` fixes both: it holds the key, and it caches each response so the
whole site shares one upstream call.

| Route | What it does | Cache |
| --- | --- | --- |
| `GET /api/status` | which provider is active, and whether a key is set | none |
| `GET /api/matches?view=live\|today\|upcoming\|recent` | fixtures and scores | 45s live, 5min otherwise |
| `GET /api/match/:id` | one match | 60s |
| `GET /api/standings?competition=PL` | league table | 10min |

There is also a local limiter in `server.js` that refuses to make more than 9
upstream calls a minute, so the site can never get your key blocked.

## Picking a provider

Both are wired up. Set `PROVIDER` in `.env`.

**football-data.org** (default)

- Free forever, no credit card.
- 12 competitions: Premier League, La Liga, Bundesliga, Serie A, Ligue 1,
  Champions League, Eredivisie, Primeira Liga, Championship, Brasileirao,
  World Cup, Euros.
- Fixtures, results, tables. **Scores are delayed** - the pricing page lists
  "Scores delayed" on Free and "Live scores" only from the €12/month plan.
- 10 calls a minute.

**API-Football**

- Free tier has the real livescore endpoint, 100 calls a day.
- Free plans are limited in which seasons they can read. Several independent
  write-ups in 2026 put the free window at roughly 2022-2024, so check with your
  own key before assuming the current season works.
- 100 calls a day is about one call every 14 minutes, which is not enough for a
  site that refreshes live scores. The paid plan is $19/month for 7,500.

So: football-data.org for a site that mostly does news, transfers and fixtures,
with scores that can lag. If genuinely live scores matter more than anything
else, take API-Football's paid tier and set `PROVIDER=api-football`.

The front end never knows which one is in use. Both adapters in
`lib/providers.js` return the same shape:

```js
{
  id: "fd-9001",
  competition: { code: "PL", name: "Premier League", emblem: "..." },
  kickoff: "2026-12-23T17:30:00Z",
  status: "LIVE",              // LIVE | HT | FT | SCHEDULED | POSTPONED
  minute: 67,
  home: { name, shortName, crest, score },
  away: { name, shortName, crest, score },
  venue: "Emirates Stadium",
  matchday: 18
}
```

To add a third provider, copy one adapter and return that shape.

## Publishing content

Everything is a JSON file in `data/`. Edit, save, refresh the page. No CMS, no
rebuild.

**Add an article** - copy an object in `data/news.json`:

```json
{
  "id": "my-new-story",
  "title": "Headline goes here",
  "excerpt": "One or two sentences that appear under the headline.",
  "category": "news",
  "competition": "PL",
  "author": "Sooraj",
  "publishedAt": "2026-12-24T09:00:00Z",
  "readMinutes": 4,
  "featured": false,
  "cover": "cover-3",
  "tags": ["Transfers"],
  "body": ["First paragraph.", "Second paragraph."]
}
```

`id` must be unique - it becomes the URL, `/article?id=my-new-story`.
`category` is one of `news`, `transfer`, `analysis`, `preview`, `report`.
`cover` is one of `cover-1` to `cover-6`. Those are CSS gradients in `style.css`,
not image files. To use a real photo, add the file to `public/assets/img/` and
replace the cover `div` in `common.js` with an `<img>`.
`featured: true` puts it in the big block at the top of the home page.
Delete `"sample": true` when you publish something real and the grey "Sample"
tag disappears.

**Add a transfer** - copy an object in `data/transfers.json`. `status` is `done`,
`advanced`, `rumour` or `failed`, and it sets the badge colour.

**Add a highlight** - copy an object in `data/highlights.json`. Put the video id
(the part after `watch?v=` in the YouTube URL) into `videoId` and the card shows
the real thumbnail. Leave `videoId` empty and the card links to the channel.

## Copyright on highlights

The site links out. It never hosts or embeds match footage. That is deliberate:
the footage belongs to the league and the clubs, and a card pointing at their own
upload is both legal and better for them. Do not download highlights and reupload
them - that is the one thing on a site like this that reliably gets channels
struck.

## Deploying free

The server needs to run somewhere, so use a host that runs Node:

**Render** - free web service, no card. Push the folder to GitHub, then
New > Web Service, connect the repo, Build Command `npm install`, Start Command
`node server.js`. Add your `FOOTBALL_DATA_KEY` under Environment. Render sets
`PORT` for you and `server.js` already reads it.

**Fly.io / Railway** - same idea, `node server.js` is the start command.

**Static-only alternative**: GitHub Pages, Netlify and Vercel will host the
`public/` folder for free, but the `/api/*` routes will not exist there, so the
site falls back to `data/sample.json`. Fine for a demo, not for live scores.

## The design

The site is set like a printed football paper, not a dark app dashboard:

- **Ground**: newsprint cream (`--paper`), ink black text, hairline rules
  instead of cards, shadows and rounded corners.
- **Type**: one serif for headlines, decks, numerals and article body (system
  serif - Iowan Old Style, Palatino, Georgia - so nothing to download); one
  uppercase sans for labels, nav, kickers and table headers; monospace for
  minutes and column labels.
- **One accent**: a deep red (`--red`), used only for live states, the wordmark
  square and links on hover. Nothing else is coloured.
- **Plates, not photos**: every cover is drawn in CSS - a flat ink block, a
  halftone screen and a printed mark. Six variants (`cover-1`..`cover-6`), two
  light and four dark, so a page of cards has rhythm without image files.
- **Live reads instantly**: red spine, tinted ground, red numerals and a
  `LIVE 67'` tab on the scoreboard.

## Files that matter when you change things

| Want to change | File |
| --- | --- |
| Colours, spacing, type | `public/assets/css/style.css` (the `:root` block at the top) |
| Site name and logo | the `<header>` block in each `.html` file |
| Nav items | `<nav class="top-nav">` and `<nav class="tabbar">` in each `.html` file |
| Which competitions | `COMPETITIONS` in `.env` |
| How often scores refresh | the `TTL` object in `server.js` |
| Card layouts | `articleCardHtml`, `matchRowHtml`, `highlightCardHtml` in `common.js` |

The header and footer are copied into each HTML file rather than injected by
JavaScript. That keeps the first paint fast and the markup readable, at the cost
of editing six files when you rename the site. If that starts to hurt, that is
the moment to move to a static site generator.

## Known limits

- No line-ups, goal scorers or cards: those are on football-data.org's paid tier.
  The note on the match page says so.
- No search, no comments, no user accounts.
- Scores on the free tier can lag a few minutes. The matches page says this
  rather than pretending otherwise.
- Crest and emblem images are hotlinked from football-data.org's CDN. Fine for
  personal projects; for a commercial site, host them yourself.
