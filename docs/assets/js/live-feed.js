/**
 * The live feed.
 *
 * The published copy of this site is plain files on GitHub Pages: there is no
 * server and there is no key anywhere in the repository. So the browser talks
 * straight to ESPN's public scoreboard service, which sends
 * `Access-Control-Allow-Origin: *`, needs no sign-up and no key, and updates
 * its scores as the matches happen.
 *
 * Everything here is mapped into the same shapes `lib/providers.js` produces on
 * the server version, so no page has to know where a number came from:
 *
 *   match:  { id, provider, competition:{code,name}, kickoff, status, minute,
 *             home:{name,shortName,crest,score}, away:{...}, venue, matchday }
 *   table:  { competition:{code,name}, rows:[{position, team, played, won, ...}] }
 *
 * If the feed cannot be reached the caller falls back to the bundled copy in
 * assets/data.js, and the page says so instead of pretending.
 */

const HOST = 'https://site.api.espn.com/apis';

/** The competitions the paper covers. `espn` is ESPN's own slug. */
export const LEAGUES = [
  { code: 'PL', espn: 'eng.1', name: 'Premier League' },
  { code: 'PD', espn: 'esp.1', name: 'La Liga' },
  { code: 'SA', espn: 'ita.1', name: 'Serie A' },
  { code: 'BL1', espn: 'ger.1', name: 'Bundesliga' },
  { code: 'FL1', espn: 'fra.1', name: 'Ligue 1' },
  { code: 'CL', espn: 'uefa.champions', name: 'Champions League' },
  { code: 'ISL', espn: 'ind.1', name: 'Indian Super League' },
];

export const LEAGUE_CODES = LEAGUES.map((l) => l.code);

export function leagueName(code) {
  const l = LEAGUES.find((x) => x.code === code);
  return l ? l.name : code;
}

/* ------------------------------------------------------------------ */
/* cache                                                              */
/* ------------------------------------------------------------------ */

const TTL = {
  matches: 4 * 60 * 1000,
  standings: 10 * 60 * 1000,
  news: 5 * 60 * 1000,
  squad: 6 * 60 * 60 * 1000,
};
const PREFIX = 'pitchside-feed-v2:';
const memory = new Map();

function read(key, ttl, force = false) {
  if (force) return null;
  if (memory.has(key)) {
    const hit = memory.get(key);
    if (Date.now() - hit.at < ttl) return hit.data;
  }
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const hit = JSON.parse(raw);
    if (Date.now() - hit.at > ttl) return null;
    memory.set(key, hit);
    return hit.data;
  } catch (e) {
    return null;
  }
}

function write(key, data) {
  const hit = { at: Date.now(), data };
  memory.set(key, hit);
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(hit));
  } catch (e) {
    /* private mode or a full quota: the memory copy still does the job */
  }
}

const pending = new Map();

/** Two pages asking for the same thing at once share one request. */
function once(key, run) {
  if (pending.has(key)) return pending.get(key);
  const job = run().finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' }, mode: 'cors' });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

/* ------------------------------------------------------------------ */
/* matches                                                            */
/* ------------------------------------------------------------------ */

function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapStatus(status) {
  const type = (status && status.type) || {};
  const words = `${type.name || ''} ${type.description || ''}`.toLowerCase();
  if (/cancel|postpon|abandon|suspend/.test(words)) return 'POSTPONED';
  if (type.state === 'pre') return 'SCHEDULED';
  if (type.state === 'post') return 'FT';
  if (/halftime|half-time|half time/.test(words)) return 'HT';
  return 'LIVE';
}

function clockMinute(status) {
  const shown = parseInt(String((status && status.displayClock) || '').replace(/[^0-9]/g, ''), 10);
  if (Number.isFinite(shown) && shown > 0 && shown <= 120) return shown;
  const seconds = num(status && status.clock);
  if (seconds && seconds > 0) return Math.min(120, Math.floor(seconds / 60));
  return null;
}

function teamOf(competitor) {
  const t = (competitor && competitor.team) || {};
  const logo = t.logo || (t.logos && t.logos[0] && t.logos[0].href) || null;
  return {
    id: t.id || null,
    name: t.displayName || t.name || 'Unknown',
    shortName: t.shortName || t.displayName || t.name || 'Unknown',
    crest: logo,
    score: competitor && competitor.score !== undefined && competitor.score !== '' ? num(competitor.score) : null,
    form: (competitor && competitor.form) || null,
  };
}

function mapEvent(event, league) {
  const comp = (event.competitions || [])[0] || {};
  const list = comp.competitors || [];
  const home = teamOf(list.find((c) => c.homeAway === 'home') || list[0]);
  const away = teamOf(list.find((c) => c.homeAway === 'away') || list[1]);
  const status = mapStatus(comp.status || event.status);
  const inPlay = status === 'LIVE' || status === 'HT';
  const started = inPlay || status === 'FT';
  if (!started) {
    home.score = null;
    away.score = null;
  }
  const type = ((comp.status || event.status || {}).type) || {};
  return {
    id: `espn-${event.id}`,
    nativeId: String(event.id),
    provider: 'espn',
    competition: { code: league.code, name: league.name, emblem: null },
    kickoff: event.date || comp.date,
    status,
    minute: inPlay ? clockMinute(comp.status || event.status) : null,
    home,
    away,
    venue: (comp.venue && comp.venue.fullName) || null,
    matchday: event.week && num(event.week.number) ? num(event.week.number) : null,
    detail: type.shortDetail || null,
    espnUrl: `https://www.espn.com/soccer/match/_/gameId/${event.id}`,
  };
}

function byKickoff(a, b) {
  return new Date(a.kickoff) - new Date(b.kickoff);
}

function dedupe(list) {
  const byId = new Map();
  for (const m of list) {
    if (!m || !m.id) continue;
    const seen = byId.get(m.id);
    // a started match beats a scheduled copy of the same fixture
    if (!seen || (seen.status === 'SCHEDULED' && m.status !== 'SCHEDULED')) byId.set(m.id, m);
  }
  return [...byId.values()].sort(byKickoff);
}

function monthKey(date = new Date()) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function previousMonthKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return monthKey(d);
}

/** Which months to pull: this one, plus last month for the first days of a new one. */
function monthsWanted() {
  const now = new Date();
  const months = [monthKey(now)];
  if (now.getDate() <= 4) months.push(previousMonthKey(now));
  return months;
}

async function monthEvents(league, month) {
  const data = await getJson(`${HOST}/site/v2/sports/soccer/${league.espn}/scoreboard?dates=${month}`);
  return (data.events || []).map((e) => mapEvent(e, league));
}

/** The current matchweek only: the small payload used while matches are live. */
async function currentEvents(league) {
  const data = await getJson(`${HOST}/site/v2/sports/soccer/${league.espn}/scoreboard`);
  return (data.events || []).map((e) => mapEvent(e, league));
}

/** Every match this month, across the competitions we cover. */
export async function getMatches({ force = false } = {}) {
  return once(`get:matches:${monthKey()}:${force}`, () => loadMatches(force));
}

async function loadMatches(force) {
  const key = `matches:${monthKey()}`;
  const cached = read(key, TTL.matches, force);
  if (cached) return cached;

  const jobs = [];
  for (const league of LEAGUES) {
    for (const month of monthsWanted()) {
      jobs.push(monthEvents(league, month).catch(() => []));
    }
  }
  const lists = await Promise.all(jobs);
  const all = dedupe(lists.flat());
  if (!all.length) throw new Error('The score feed returned nothing');
  write(key, all);
  return all;
}

/**
 * A quick look at the current matchweek. Small payload, so the rail can ask
 * every 40 seconds without burning somebody's phone data.
 */
export async function refreshLive() {
  const lists = await Promise.all(LEAGUES.map((league) => currentEvents(league).catch(() => [])));
  const fresh = dedupe(lists.flat());
  if (!fresh.length) return getMatches().catch(() => []);
  const key = `matches:${monthKey()}`;
  const base = read(key, Number.MAX_SAFE_INTEGER) || [];
  const byId = new Map(base.map((m) => [m.id, m]));
  for (const m of fresh) byId.set(m.id, m);
  const merged = [...byId.values()].sort(byKickoff);
  write(key, merged);
  return merged;
}

/** The four tabs on the matches page. */
export async function matchesView(view) {
  const all = await getMatches();
  const now = Date.now();
  if (view === 'live') return all.filter((m) => m.status === 'LIVE' || m.status === 'HT');
  if (view === 'recent') {
    return all
      .filter((m) => m.status === 'FT' || m.status === 'POSTPONED')
      .sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff))
      .slice(0, 80);
  }
  if (view === 'all') return all.slice().sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff));
  if (view === 'upcoming') {
    return all
      .filter((m) => m.status === 'SCHEDULED' && new Date(m.kickoff).getTime() > now - 3 * 3600 * 1000)
      .sort(byKickoff)
      .slice(0, 80);
  }
  // today: today's card, then the next ten days, so the page is never empty
  const from = now - 6 * 3600 * 1000;
  const to = now + 11 * 86400 * 1000;
  return all
    .filter((m) => {
      const t = new Date(m.kickoff).getTime();
      return t >= from && t <= to;
    })
    .sort(byKickoff);
}

export async function getMatch(id) {
  const native = String(id).replace(/^espn-/, '');
  const all = await getMatches().catch(() => []);
  const hit = all.find((m) => m.nativeId === native || m.id === id);
  if (hit) return hit;
  // a match from outside this month: ask for it directly
  const data = await getJson(`${HOST}/site/v2/sports/soccer/eng.1/summary?event=${encodeURIComponent(native)}`);
  const header = (data.header || {}).competitions || [];
  if (!header.length) return null;
  return null;
}

/* ------------------------------------------------------------------ */
/* tables                                                             */
/* ------------------------------------------------------------------ */

function statMap(entry) {
  const out = {};
  for (const s of entry.stats || []) out[s.name] = s.value;
  return out;
}

export async function getStandings(code) {
  return once(`get:standings:${code}`, () => loadStandings(code));
}

async function loadStandings(code) {
  const league = LEAGUES.find((l) => l.code === code);
  if (!league) return null;
  const key = `standings:${code}`;
  const cached = read(key, TTL.standings);
  if (cached) return cached;

  const data = await getJson(`${HOST}/v2/sports/soccer/${league.espn}/standings`);
  const groups = data.children || [];
  let rows = [];
  for (const group of groups) {
    const entries = ((group.standings || {}).entries) || [];
    for (const entry of entries) {
      const s = statMap(entry);
      const team = entry.team || {};
      rows.push({
        position: num(s.rank),
        team: {
          id: team.id || null,
          name: team.displayName || team.name || 'Unknown',
          shortName: team.shortName || team.displayName || team.name || 'Unknown',
          crest: (team.logos && team.logos[0] && team.logos[0].href) || team.logo || null,
          score: null,
        },
        played: num(s.gamesPlayed),
        won: num(s.wins),
        drawn: num(s.ties),
        lost: num(s.losses),
        goalsFor: num(s.pointsFor),
        goalsAgainst: num(s.pointsAgainst),
        goalDiff: num(s.pointDifferential),
        points: num(s.points),
        form: null,
      });
    }
  }

  // a cup with groups restarts its ranking in every group, so rank them all together
  if (groups.length > 1) {
    rows.sort((a, b) => (b.points || 0) - (a.points || 0) || (b.goalDiff || 0) - (a.goalDiff || 0));
    rows.forEach((r, i) => {
      r.position = i + 1;
    });
  } else {
    rows.sort((a, b) => (a.position || 99) - (b.position || 99));
  }

  const table = {
    competition: { code, name: league.name, emblem: null },
    rows,
  };
  write(key, table);
  return table;
}

/* ------------------------------------------------------------------ */
/* news                                                               */
/* ------------------------------------------------------------------ */

const TRANSFER_WORDS = /\b(transfer|signs?|signed|signing|loan|deal|fee|move|joins?|bid|contract|release clause|swap|sale)\b/i;

function leagueFromCategories(article) {
  for (const cat of article.categories || []) {
    if (cat.type !== 'league' || !cat.description) continue;
    const desc = cat.description.toLowerCase();
    if (desc.includes('premier league')) return 'PL';
    if (desc.includes('laliga') || desc.includes('la liga')) return 'PD';
    if (desc.includes('serie a')) return 'SA';
    if (desc.includes('bundesliga')) return 'BL1';
    if (desc.includes('ligue 1')) return 'FL1';
    if (desc.includes('champions league')) return 'CL';
    if (desc.includes('super league') || desc.includes('indian')) return 'ISL';
  }
  return null;
}

function tagsFromCategories(article) {
  const tags = [];
  for (const cat of article.categories || []) {
    if (cat.type === 'team' || cat.type === 'athlete') {
      if (cat.description) tags.push(cat.description);
    }
  }
  return [...new Set(tags)].slice(0, 4);
}

function webUrl(article) {
  return (article.links && article.links.web && article.links.web.href) || '';
}

function mapArticle(article, sourceLeague) {
  const text = `${article.headline || ''} ${article.description || ''}`;
  return {
    id: `espn-${article.id}`,
    title: article.headline || '',
    excerpt: article.description || '',
    category: TRANSFER_WORDS.test(text) ? 'transfer' : 'news',
    competition: leagueFromCategories(article) || sourceLeague,
    author: 'ESPN',
    source: 'ESPN',
    url: webUrl(article),
    publishedAt: article.published || article.lastModified || new Date().toISOString(),
    readMinutes: null,
    tags: tagsFromCategories(article),
    image: (article.images && article.images[0] && article.images[0].url) || null,
    body: [],
  };
}

function mapVideo(article, sourceLeague) {
  return {
    id: `espn-video-${article.id}`,
    title: article.headline || '',
    competition: leagueFromCategories(article) || sourceLeague,
    channel: 'ESPN',
    channelUrl: webUrl(article),
    date: (article.published || '').slice(0, 10),
    cover: 'hl-1',
  };
}

/** Headlines, summaries and clips, newest first. */
export async function getNews({ force = false } = {}) {
  return once(`get:news:${force}`, () => loadNews(force));
}

async function loadNews(force) {
  const cached = read('news', TTL.news, force);
  if (cached) return cached;

  const lists = await Promise.all(
    LEAGUES.map((league) =>
      getJson(`${HOST}/site/v2/sports/soccer/${league.espn}/news?limit=20`)
        .then((d) => (d.articles || []).map((a) => ({ a, league })))
        .catch(() => [])
    )
  );

  const seen = new Map();
  for (const item of lists.flat()) {
    if (!item.a || !item.a.id || seen.has(item.a.id)) continue;
    seen.set(item.a.id, item);
  }
  const all = [...seen.values()];
  const byDate = (x, y) => new Date(y.publishedAt || y.date) - new Date(x.publishedAt || x.date);

  const payload = {
    stories: all
      .filter(({ a }) => a.type !== 'Media')
      .map(({ a, league }) => mapArticle(a, league.code))
      .filter((a) => a.title && a.excerpt && a.url)
      .sort(byDate),
    videos: all
      .filter(({ a }) => a.type === 'Media')
      .map(({ a, league }) => mapVideo(a, league.code))
      .filter((v) => v.title && v.channelUrl)
      .sort(byDate),
  };
  write('news', payload);
  return payload;
}

/* ------------------------------------------------------------------ */
/* squads                                                             */
/* ------------------------------------------------------------------ */

export async function getSquad(teamId, code) {
  if (!teamId) return null;
  return once(`get:squad:${code}:${teamId}`, () => loadSquad(teamId, code));
}

async function loadSquad(teamId, code) {
  const league = LEAGUES.find((l) => l.code === code) || LEAGUES[0];
  const key = `squad:${league.code}:${teamId}`;
  const cached = read(key, TTL.squad);
  if (cached) return cached;

  const data = await getJson(`${HOST}/site/v2/sports/soccer/${league.espn}/teams/${encodeURIComponent(teamId)}/roster`);
  const players = (data.athletes || []).map((a) => ({
    id: a.id,
    name: a.displayName || a.fullName || '',
    shortName: a.shortName || a.displayName || '',
    position: (a.position && (a.position.abbreviation || a.position.displayName)) || '',
    positionName: (a.position && a.position.displayName) || '',
    age: num(a.age),
    jersey: a.jersey || null,
    country: (a.citizenship && a.citizenship.country) || (a.birthPlace && a.birthPlace.country) || null,
  })).filter((p) => p.name);
  if (!players.length) return null;
  write(key, players);
  return players;
}

/* ------------------------------------------------------------------ */
/* one call the pages make to find out whether the feed is up         */
/* ------------------------------------------------------------------ */

export async function ping() {
  const cached = read('ping', 2 * 60 * 1000);
  if (cached) return cached;
  await getMatches();
  write('ping', true);
  return true;
}
