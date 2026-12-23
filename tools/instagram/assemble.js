'use strict';

/**
 * Assembles the day's posts.
 *
 *   node tools/instagram/assemble.js
 *   node tools/instagram/assemble.js --allow-sample --max 4 --date 2026-12-23
 *
 * What it does, in order:
 *   1. reads the same ESPN feed the pages read
 *   2. picks what is worth a card today: full-time scores, the biggest table
 *      move, the next fixture, and a headline in Pitchside's own words
 *   3. photographs each card into docs/social/<date>/
 *   4. writes the day's queue and a preview page a person can read
 *
 * It never publishes anything. Publishing is publish.js, and it only runs when
 * the account owner has turned it on.
 */

const fs = require('fs');
const path = require('path');
const { scoreCard, tableCard, fixtureCard, headlineCard } = require('./lib/cards');
const { renderToJpeg, close } = require('./lib/render');
const { LEAGUES, scoreboard, monthScoreboard, standings, istParts } = require('./lib/feed');
const { SITE_URL, esc } = require('./lib/identity');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'social');
const NEWS = path.join(ROOT, 'data', 'news.json');

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const inline = args.find((a) => a.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] && !args[at + 1].startsWith('--') ? args[at + 1] : fallback;
};

const MAX_POSTS = Number(opt('max', 3));
const ALLOW_SAMPLE = flag('allow-sample');
const FORCE = flag('force');
const NOW = new Date();
const TODAY = opt('date', istParts(NOW).date);

const log = (...parts) => console.log('[assemble]', ...parts);

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

const queueFile = (date) => path.join(OUT, 'queue', `${date}.json`);
const publishedFile = path.join(OUT, 'published.json');
const stateFile = path.join(OUT, 'state', 'standings.json');

/* ------------------------------------------------------------------ */
/* what is worth a card today                                         */
/* ------------------------------------------------------------------ */

const hoursAgo = (iso, hours) => {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && NOW.getTime() - t <= hours * 3600 * 1000;
};

async function finishedToday() {
  const found = [];
  for (const league of LEAGUES) {
    let events = [];
    try {
      events = await scoreboard(league);
    } catch (error) {
      log(`scoreboard ${league.code}: ${error.message}`);
      continue;
    }
    for (const m of events) {
      if (m.status !== 'FT') continue;
      if (!hoursAgo(m.kickoff, 30)) continue;
      found.push(m);
    }
    // the ISL is the paper's own beat: once it has a result, stop looking
    if (found.some((m) => m.competition.code === 'ISL') && league.code === 'ISL') break;
  }
  return found.sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff));
}

async function nextFixtures() {
  const order = ['ISL', 'PL', 'PD', 'SA', 'BL1', 'FL1', 'CL'];
  for (const code of order) {
    const league = LEAGUES.find((l) => l.code === code);
    if (!league) continue;
    let events = [];
    try {
      events = await scoreboard(league);
    } catch (error) {
      log(`fixtures ${code}: ${error.message}`);
      continue;
    }
    const pick = (list) =>
      list
        .filter((m) => m.status === 'SCHEDULED' && new Date(m.kickoff).getTime() > NOW.getTime() + 45 * 60 * 1000)
        .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));

    let ahead = pick(events);

    // between rounds the matchweek scoreboard can be empty, so ask for the
    // calendar months either side before giving up on this competition
    if (!ahead.length) {
      const now = istParts(NOW);
      const nextMonthDate = new Date(NOW.getFullYear(), NOW.getMonth() + 1, 1);
      for (const month of [now.month, istParts(nextMonthDate).month]) {
        try {
          ahead = pick(await monthScoreboard(league, month));
        } catch (error) {
          log(`fixtures ${code} ${month}: ${error.message}`);
        }
        if (ahead.length) break;
      }
    }
    if (ahead.length) return { league, matches: ahead.slice(0, 3) };
  }
  return null;
}

/** The biggest move in the table since the last card. */
function biggestMove(code, previous, current) {
  if (!previous || !previous.rows || !current || !current.rows.length) return null;
  const before = new Map(previous.rows.map((r) => [r.team, r.position]));
  let best = null;
  for (const row of current.rows) {
    const was = before.get(row.team.name);
    if (was == null || row.position == null) continue;
    const delta = was - row.position; // up the table is positive
    if (!best || Math.abs(delta) > Math.abs(best.delta)) best = { team: row.team.name, delta, was, now: row.position };
  }
  return best && best.delta !== 0 ? best : null;
}

function ownHeadlines() {
  const data = readJson(NEWS, { articles: [] });
  return (data.articles || [])
    .filter((a) => (ALLOW_SAMPLE ? true : a.sample !== true))
    .filter((a) => hoursAgo(a.publishedAt, 96))
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
}

/* ------------------------------------------------------------------ */
/* the preview page                                                   */
/* ------------------------------------------------------------------ */

function previewPage(items, published) {
  const done = new Set(published.map((p) => p.key));
  const card = (item) => `
    <article class="post ${done.has(item.key) ? 'done' : ''}">
      <img src="${esc(item.image.replace(/^docs\/social\//, ''))}" alt="${esc(item.alt)}" loading="lazy">
      <div class="meta">
        <span class="type">${esc(item.type)}</span>
        <span class="state">${done.has(item.key) ? 'published' : 'waiting'}</span>
      </div>
      <pre class="caption">${esc(item.caption)}</pre>
    </article>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pitchside - the Instagram queue</title>
<meta name="robots" content="noindex">
<style>
  :root { --paper:#f4f0e4; --ink:#16140e; --ink3:#6d6757; --rule:#c3bba5; --red:#b3261e; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--paper); color:var(--ink); font-family: Georgia, serif; }
  header { padding: 28px 22px 18px; border-bottom: 3px solid var(--ink); }
  h1 { margin:0; font-size: 30px; letter-spacing:-.01em; }
  h1 span { color: var(--red); }
  header p { margin: 8px 0 0; font-family: system-ui, sans-serif; font-size: 13px; color: var(--ink3); }
  main { padding: 22px; display: grid; gap: 28px; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
  .post { border: 1px solid var(--rule); padding: 12px; background: #faf7ee; }
  .post img { width: 100%; height: auto; display: block; border: 1px solid var(--rule); }
  .meta { display:flex; justify-content:space-between; font-family: system-ui, sans-serif; font-size: 11px; letter-spacing:.12em; text-transform: uppercase; color: var(--ink3); padding: 10px 0 6px; }
  .post.done .state { color: #1f4a37; }
  .post:not(.done) .state { color: var(--red); }
  .caption { white-space: pre-wrap; font-family: system-ui, sans-serif; font-size: 13px; line-height: 1.5; margin: 0; color: #3e3a2f; }
  footer { padding: 20px 22px 40px; font-family: system-ui, sans-serif; font-size: 12px; color: var(--ink3); border-top: 1px solid var(--rule); margin-top: 20px; }
</style>
</head>
<body>
  <header>
    <h1>Pitch<span>.</span>side &mdash; the Instagram queue</h1>
    <p>Cards made from the site's own feed and stories. Nothing here is posted until publishing is switched on.</p>
  </header>
  <main>${items.map(card).join('') || '<p>No cards yet.</p>'}</main>
  <footer>Built ${new Date().toISOString().slice(0, 10)} &middot; ${SITE_URL}</footer>
</body>
</html>`;
}

/* ------------------------------------------------------------------ */

/** Delete card folders and queue files older than `days`, never published.json. */
function prune(days) {
  const cutoff = new Date(NOW.getTime() - days * 86400 * 1000).toISOString().slice(0, 10);
  for (const entry of fs.readdirSync(OUT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (entry.name === 'state' || entry.name === 'queue') continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(entry.name) && entry.name < cutoff) {
      fs.rmSync(path.join(OUT, entry.name), { recursive: true, force: true });
      log(`pruned cards from ${entry.name}`);
    }
  }
  const queueDir = path.join(OUT, 'queue');
  if (!fs.existsSync(queueDir)) return;
  for (const file of fs.readdirSync(queueDir)) {
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(file)) continue;
    if (file.slice(0, 10) < cutoff) fs.rmSync(path.join(queueDir, file), { force: true });
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });

  const published = readJson(publishedFile, []);
  const publishedKeys = new Set(published.map((p) => p.key));
  const queue = readJson(queueFile(TODAY), { date: TODAY, items: [] });
  const queuedKeys = new Set(queue.items.map((i) => i.key));

  const want = (key) => FORCE || (!publishedKeys.has(key) && !queuedKeys.has(key));

  const cards = [];

  // 1. full-time scores - at most two, the ISL first
  const results = await finishedToday();
  const islResults = results.filter((m) => m.competition.code === 'ISL');
  const picked = [...islResults, ...results.filter((m) => m.competition.code !== 'ISL')].slice(0, 2);
  for (const match of picked) {
    const card = scoreCard(match);
    if (want(card.key)) cards.push(card);
  }

  // 2. the table, when somebody moved
  const state = readJson(stateFile, {});
  const isl = LEAGUES.find((l) => l.code === 'ISL');
  let table = null;
  try {
    table = await standings(isl);
  } catch (error) {
    log(`standings: ${error.message}`);
  }
  if (table && table.rows.length) {
    const previous = state.ISL;
    const mover = biggestMove('ISL', previous, table);
    if (mover) {
      const card = tableCard({
        competition: table.competition,
        matchday: (previous && previous.matchday) || null,
        rows: table.rows,
        mover,
      });
      if (want(card.key)) cards.push(card);
    }
    // remember today's table so tomorrow can tell who moved
    writeJson(stateFile, {
      ...state,
      ISL: {
        date: TODAY,
        matchday: table.matchday || (previous && previous.matchday) || null,
        rows: table.rows.map((r) => ({ team: r.team.name, position: r.position, points: r.points })),
      },
    });
  }

  // 3. what is next
  const next = await nextFixtures();
  if (next) {
    const card = fixtureCard({ competition: next.league, matches: next.matches });
    if (want(card.key)) cards.push(card);
  }

  // 4. a story in the paper's own words
  for (const article of ownHeadlines().slice(0, 1)) {
    const card = headlineCard(article);
    if (want(card.key)) cards.push(card);
  }

  const chosen = cards.slice(0, MAX_POSTS);
  if (!chosen.length) {
    log('nothing new worth a card right now');
  }

  const made = [];
  for (const card of chosen) {
    const file = path.join(OUT, TODAY, `${card.slug}.jpg`);
    const { bytes } = await renderToJpeg(card, file);
    const image = path.relative(ROOT, file).split(path.sep).join('/');
    const item = {
      key: card.key,
      type: card.type,
      date: TODAY,
      image,
      imageUrl: `${SITE_URL}/${image.replace(/^docs\//, '')}`,
      width: card.size.width,
      height: card.size.height,
      bytes,
      caption: card.caption,
      alt: card.alt.slice(0, 1000),
      status: 'queued',
      createdAt: new Date().toISOString(),
    };
    made.push(item);
    log(`${card.type}: ${image} (${Math.round(bytes / 1024)} KB)`);
  }
  await close();

  if (made.length) {
    queue.items.push(...made);
    writeJson(queueFile(TODAY), queue);
  }

  // the preview shows the last few days, newest first, so the queue reads like a page
  const recent = [];
  const queueDir = path.join(OUT, 'queue');
  const days = fs.existsSync(queueDir)
    ? fs
        .readdirSync(queueDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .reverse()
        .slice(0, 5)
    : [];
  for (const day of days) {
    const file = readJson(path.join(queueDir, day), { items: [] });
    recent.push(...(file.items || []));
  }
  fs.writeFileSync(path.join(OUT, 'preview.html'), previewPage(recent, published));

  // keep the last 30 days of cards; older images stay on Instagram, not in git
  prune(30);
  log(`queue: ${queue.items.length} item(s) for ${TODAY}, ${published.length} published so far`);
}

main().catch(async (error) => {
  await close();
  console.error('[assemble] failed:', error.stack || error.message);
  process.exit(1);
});
