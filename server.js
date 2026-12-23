'use strict';

/**
 * Football site server.
 *
 * Why a server at all, when the rest of the site is plain HTML/CSS/JS?
 * Two reasons:
 *   1. Your API key stays on the server. If the browser called the football API
 *      directly, anyone could open DevTools and copy your key.
 *   2. The free tiers are rate limited (10 calls a minute on football-data.org,
 *      100 a day on API-Football). This server caches responses so the whole
 *      site can share one upstream call.
 *
 * Run it with:  node server.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { createProvider } = require('./lib/providers');

/* ------------------------------------------------------------------ */
/* .env loader - no dependency needed for something this small         */
/* ------------------------------------------------------------------ */

function loadEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const rawLine of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

/* ------------------------------------------------------------------ */
/* config                                                             */
/* ------------------------------------------------------------------ */

const PORT = Number(process.env.PORT) || 3000;
const PROVIDER = (process.env.PROVIDER || 'football-data').trim().toLowerCase();

const COMPETITIONS = (process.env.COMPETITIONS || 'PL,PD,BL1,SA,FL1,CL')
  .split(',')
  .map((c) => c.trim())
  .filter(Boolean);

// API-Football wants a season year. European seasons are named by the year they
// start in, so anything from July onwards belongs to this year's season.
function currentSeason() {
  const now = new Date();
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

const provider = createProvider({
  provider: PROVIDER,
  footballDataKey: (process.env.FOOTBALL_DATA_KEY || '').trim(),
  apiFootballKey: (process.env.API_FOOTBALL_KEY || '').trim(),
  competitions: COMPETITIONS,
  season: Number(process.env.SEASON) || currentSeason(),
});

/* ------------------------------------------------------------------ */
/* cache                                                              */
/* ------------------------------------------------------------------ */

const cache = new Map(); // key -> { expires, value }

function cached(key, ttlMs, loader) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);
  return loader().then((value) => {
    cache.set(key, { expires: Date.now() + ttlMs, value });
    return value;
  });
}

/* ------------------------------------------------------------------ */
/* rate limiter - stays under the provider's calls-per-minute cap      */
/* ------------------------------------------------------------------ */

const LIMIT_PER_MINUTE = 9; // football-data.org free tier allows 10
let windowStart = Date.now();
let callsThisWindow = 0;

function takeRateLimitSlot() {
  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    callsThisWindow = 0;
  }
  if (callsThisWindow >= LIMIT_PER_MINUTE) {
    throw new Error('Local rate limit reached, try again in a moment.');
  }
  callsThisWindow += 1;
}

/* ------------------------------------------------------------------ */
/* sample data - what the site shows before a key is added             */
/* ------------------------------------------------------------------ */

function sampleData() {
  const file = path.join(__dirname, 'data', 'sample.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/* ------------------------------------------------------------------ */
/* api handlers                                                       */
/* ------------------------------------------------------------------ */

const TTL = {
  // live polls as often as the provider actually updates, and no faster
  live: (provider && provider.pollIntervalMs) || 45_000,
  matches: 5 * 60_000,
  match: 60_000,
  standings: 10 * 60_000,
  scorers: 10 * 60_000,
};

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

/**
 * Falls back to the sample data whenever there is no provider, or the provider
 * errors. The front end gets `source` so it can say so honestly in the UI.
 */
async function withFallback(loader, fallbackFn) {
  if (!provider) {
    return { source: 'sample', reason: 'no-api-key', ...fallbackFn() };
  }
  try {
    takeRateLimitSlot();
    return { source: 'live-api', ...(await loader()) };
  } catch (err) {
    console.warn(`[api] ${err.message}`);
    return { source: 'sample', reason: 'api-error', error: err.message, ...fallbackFn() };
  }
}

async function handleMatches(query) {
  const view = query.get('view') || 'today';
  const sample = sampleData();

  const matches = await withFallback(
    async () => cached(`matches:${view}`, view === 'live' ? TTL.live : TTL.matches, async () => {
      if (view === 'live') {
        return { matches: await provider.liveMatches(), updatedAt: new Date().toISOString() };
      }
      if (view === 'recent') {
        const from = new Date();
        from.setUTCDate(from.getUTCDate() - 5);
        const rows = await provider.matchesByDateRange(isoDate(from), isoDate(new Date()));
        return {
          matches: rows.filter((m) => m.status === 'FT'),
          updatedAt: new Date().toISOString(),
        };
      }
      // today + upcoming share one call covering a week
      const from = new Date();
      from.setUTCDate(from.getUTCDate() - 1);
      const to = new Date();
      to.setUTCDate(to.getUTCDate() + 7);
      const rows = await provider.matchesByDateRange(isoDate(from), isoDate(to));
      return { matches: rows, updatedAt: new Date().toISOString() };
    }),
    () => {
      if (view === 'live') return { matches: sample.matches.filter((m) => m.status === 'LIVE' || m.status === 'HT') };
      if (view === 'recent') return { matches: sample.matches.filter((m) => m.status === 'FT') };
      return { matches: sample.matches };
    }
  );

  return matches;
}

async function handleMatch(id) {
  const sample = sampleData();
  return withFallback(
    async () =>
      cached(`match:${id}`, TTL.match, async () => {
        const nativeId = id.replace(/^(fd|af)-/, '');
        const found = await provider.match(nativeId);
        if (!found) throw new Error(`Match ${id} not found`);
        return { match: found };
      }),
    () => ({ match: sample.matches.find((m) => m.id === id) || null })
  );
}

async function handleStandings(query) {
  const code = query.get('competition') || COMPETITIONS[0];
  const sample = sampleData();
  return withFallback(
    async () => cached(`standings:${code}`, TTL.standings, async () => ({ standings: await provider.standings(code) })),
    () => ({ standings: sample.standings[code] || sample.standings[sample.defaultCompetition] })
  );
}

async function handleScorers(query) {
  const code = query.get('competition') || COMPETITIONS[0];
  const sample = sampleData();
  return withFallback(
    async () => cached(`scorers:${code}`, TTL.scorers, async () => ({ scorers: await provider.topScorers(code) })),
    () => ({ scorers: sample.scorers ? sample.scorers[code] || sample.scorers[sample.defaultCompetition] : null })
  );
}

function handleStatus() {
  return {
    provider: provider ? provider.label : null,
    providerName: provider ? provider.name : null,
    mode: provider ? 'api' : 'sample',
    hasKey: Boolean(provider),
    liveIsDelayed: provider ? provider.liveIsDelayed : true,
    pollIntervalMs: provider ? provider.pollIntervalMs : null,
    delayNote: provider ? provider.delayNote : null,
    competitions: COMPETITIONS,
    message: provider
      ? null
      : 'Running on sample data. Add an API key to .env to show real matches.',
  };
}

/* ------------------------------------------------------------------ */
/* static file serving                                                */
/* ------------------------------------------------------------------ */

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function serveFile(res, rootDir, urlPath) {
  // Resolve inside the root and reject anything that escapes it.
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(rootDir, safePath);
  if (!filePath.startsWith(rootDir)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      // Content files change while you edit them, so don't cache them hard.
      'Cache-Control': rootDir === DATA_DIR ? 'no-cache' : 'public, max-age=300',
    });
    res.end(buf);
  });
}

/* ------------------------------------------------------------------ */
/* router                                                             */
/* ------------------------------------------------------------------ */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  try {
    if (pathname === '/api/status') {
      return sendJson(res, 200, handleStatus());
    }
    if (pathname === '/api/matches') {
      return sendJson(res, 200, await handleMatches(url.searchParams));
    }
    if (pathname.startsWith('/api/match/')) {
      return sendJson(res, 200, await handleMatch(pathname.slice('/api/match/'.length)));
    }
    if (pathname === '/api/standings') {
      return sendJson(res, 200, await handleStandings(url.searchParams));
    }
    if (pathname === '/api/scorers') {
      return sendJson(res, 200, await handleScorers(url.searchParams));
    }
    if (pathname.startsWith('/data/')) {
      return serveFile(res, DATA_DIR, pathname.slice('/data/'.length));
    }

    // Pretty URLs: /matches -> /matches.html
    let filePath = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!path.extname(filePath)) filePath += '.html';
    return serveFile(res, PUBLIC_DIR, filePath);
  } catch (err) {
    console.error(err);
    return sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  const mode = provider ? `${provider.label}` : 'sample data (no API key)';
  console.log(`\n  Football site running at http://localhost:${PORT}`);
  console.log(`  Data source: ${mode}`);
  console.log(`  Competitions: ${COMPETITIONS.join(', ')}\n`);
});
