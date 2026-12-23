'use strict';

/**
 * The same public feed the site reads in the browser, read here instead.
 *
 * site/api.espn.com sends `Access-Control-Allow-Origin: *` and needs no key,
 * which is why the published site can read it with no server. A GitHub runner
 * is just another client, so the cards are built from the same numbers a
 * reader sees on the page, not from a second source that could disagree.
 *
 * Shapes are the ones docs/assets/js/live-feed.js already produces, so a card
 * and a page can never mean different things by the same match.
 */

const HOST = 'https://site.api.espn.com/apis';

const LEAGUES = [
  { code: 'ISL', espn: 'ind.1', name: 'Indian Super League' },
  { code: 'PL', espn: 'eng.1', name: 'Premier League' },
  { code: 'PD', espn: 'esp.1', name: 'La Liga' },
  { code: 'SA', espn: 'ita.1', name: 'Serie A' },
  { code: 'BL1', espn: 'ger.1', name: 'Bundesliga' },
  { code: 'FL1', espn: 'fra.1', name: 'Ligue 1' },
  { code: 'CL', espn: 'uefa.champions', name: 'Champions League' },
];

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

async function getJson(url, { tries = 3 } = {}) {
  let lastError;
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'pitchside-instagram/1.0' },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`${url} answered ${res.status}`);
      return await res.json();
    } catch (error) {
      lastError = error;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw lastError;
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

function teamOf(c) {
  const t = (c && c.team) || {};
  return {
    id: t.id || null,
    name: t.displayName || t.name || 'Unknown',
    shortName: t.shortName || t.displayName || t.name || 'Unknown',
    score: c && c.score !== undefined && c.score !== '' ? num(c.score) : null,
  };
}

function mapEvent(event, league) {
  const comp = (event.competitions || [])[0] || {};
  const list = comp.competitors || [];
  const home = teamOf(list.find((c) => c.homeAway === 'home') || list[0]);
  const away = teamOf(list.find((c) => c.homeAway === 'away') || list[1]);
  const status = mapStatus(comp.status || event.status);
  if (status === 'SCHEDULED') {
    home.score = null;
    away.score = null;
  }
  return {
    nativeId: String(event.id),
    provider: 'espn',
    competition: { code: league.code, name: league.name },
    kickoff: event.date || comp.date,
    status,
    home,
    away,
    venue: (comp.venue && comp.venue.fullName) || null,
    matchday: event.week && num(event.week.number) ? num(event.week.number) : null,
  };
}

/** This matchweek's fixtures and results for one competition. */
async function scoreboard(league) {
  const data = await getJson(`${HOST}/site/v2/sports/soccer/${league.espn}/scoreboard`);
  return (data.events || []).map((e) => mapEvent(e, league));
}

/** Every match in a calendar month (yyyymm), used to find the next fixture. */
async function monthScoreboard(league, month) {
  const data = await getJson(`${HOST}/site/v2/sports/soccer/${league.espn}/scoreboard?dates=${month}`);
  return (data.events || []).map((e) => mapEvent(e, league));
}

function statMap(entry) {
  const out = {};
  for (const s of entry.stats || []) out[s.name] = s.value;
  return out;
}

/** The league table, ranked the way the page ranks it. */
async function standings(league) {
  const data = await getJson(`${HOST}/v2/sports/soccer/${league.espn}/standings`);
  const groups = data.children || [];
  const rows = [];
  for (const group of groups) {
    for (const entry of (group.standings || {}).entries || []) {
      const s = statMap(entry);
      const team = entry.team || {};
      rows.push({
        position: num(s.rank),
        team: { name: team.displayName || team.name || 'Unknown', shortName: team.shortName || team.displayName },
        played: num(s.gamesPlayed),
        won: num(s.wins),
        drawn: num(s.ties),
        lost: num(s.losses),
        goalDiff: num(s.pointDifferential),
        points: num(s.points),
      });
    }
  }
  if (groups.length > 1) {
    rows.sort((a, b) => (b.points || 0) - (a.points || 0) || (b.goalDiff || 0) - (a.goalDiff || 0));
    rows.forEach((r, i) => {
      r.position = i + 1;
    });
  } else {
    rows.sort((a, b) => (a.position || 99) - (b.position || 99));
  }
  const matchday = rows.length ? num((data.seasons || [])[0] && null) : null;
  return { competition: { code: league.code, name: league.name }, rows, matchday };
}

/** Today in the paper's own clock. */
function istParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t).value;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    month: `${get('year')}${get('month')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
}

module.exports = { LEAGUES, HOST, scoreboard, monthScoreboard, standings, getJson, istParts };
