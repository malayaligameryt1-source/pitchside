'use strict';

/**
 * Data providers.
 *
 * Every provider is adapted into ONE shape so the front end never has to care
 * where the numbers came from. A normalised match looks like this:
 *
 *   {
 *     id:          "fd-512345",              // provider + native id
 *     provider:    "football-data",
 *     competition: { code: "PL", name: "Premier League", emblem: "https://..." },
 *     kickoff:     "2026-12-23T20:00:00Z",   // always UTC, ISO 8601
 *     status:      "LIVE" | "SCHEDULED" | "HT" | "FT" | "POSTPONED",
 *     minute:      67,                       // null unless in play
 *     home:        { name, shortName, crest, score },
 *     away:        { name, shortName, crest, score },
 *     venue:       "Emirates Stadium" | null,
 *     matchday:    18 | null
 *   }
 */

const https = require('https');

const REQUEST_TIMEOUT_MS = 8000;

/* ------------------------------------------------------------------ */
/* tiny https GET that resolves JSON, or throws a readable error       */
/* ------------------------------------------------------------------ */

function getJson(url, headers) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers, timeout: REQUEST_TIMEOUT_MS }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          // Providers put the useful reason in the body, so keep it.
          const snippet = body.slice(0, 300).replace(/\s+/g, ' ');
          return reject(new Error(`${res.statusCode} from ${new URL(url).host}: ${snippet}`));
        }
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(new Error(`Bad JSON from ${new URL(url).host}: ${body.slice(0, 120)}`));
        }
      });
    });
    req.on('timeout', () => { req.destroy(new Error(`Timed out after ${REQUEST_TIMEOUT_MS}ms`)); });
    req.on('error', reject);
  });
}

/* ------------------------------------------------------------------ */
/* shared status mapping                                               */
/* ------------------------------------------------------------------ */

// football-data.org statuses -> our four buckets
const FD_STATUS = {
  SCHEDULED: 'SCHEDULED',
  TIMED: 'SCHEDULED',
  IN_PLAY: 'LIVE',
  PAUSED: 'HT',
  EXTRA_TIME: 'LIVE',
  PENALTY_SHOOTOUT: 'LIVE',
  FINISHED: 'FT',
  AWARDED: 'FT',
  SUSPENDED: 'POSTPONED',
  POSTPONED: 'POSTPONED',
  CANCELLED: 'POSTPONED',
};

// API-Football short statuses -> our four buckets
const AF_STATUS = {
  TBD: 'SCHEDULED', NS: 'SCHEDULED',
  '1H': 'LIVE', '2H': 'LIVE', ET: 'LIVE', BT: 'LIVE', P: 'LIVE', LIVE: 'LIVE', INT: 'LIVE',
  HT: 'HT',
  FT: 'FT', AET: 'FT', PEN: 'FT', AWD: 'FT', WO: 'FT',
  PST: 'POSTPONED', CANC: 'POSTPONED', ABD: 'POSTPONED', SUSP: 'POSTPONED',
};

function team(name, shortName, crest, score) {
  return {
    name: name || 'Unknown',
    shortName: shortName || name || 'Unknown',
    crest: crest || null,
    score: Number.isInteger(score) ? score : null,
  };
}

/* ------------------------------------------------------------------ */
/* provider: football-data.org                                        */
/* ------------------------------------------------------------------ */

function footballData(key, competitions) {
  const BASE = 'https://api.football-data.org/v4';
  const headers = { 'X-Auth-Token': key };

  function mapMatch(m) {
    const status = FD_STATUS[m.status] || 'SCHEDULED';
    const live = status === 'LIVE' || status === 'HT';
    const score = m.score || {};
    const full = score.fullTime || {};
    return {
      id: `fd-${m.id}`,
      nativeId: String(m.id),
      provider: 'football-data',
      competition: {
        code: (m.competition && m.competition.code) || '',
        name: (m.competition && m.competition.name) || '',
        emblem: (m.competition && m.competition.emblem) || null,
      },
      kickoff: m.utcDate,
      status,
      minute: live ? (Number.isInteger(m.minute) ? m.minute : null) : null,
      home: team(
        m.homeTeam && m.homeTeam.name,
        m.homeTeam && m.homeTeam.shortName,
        m.homeTeam && m.homeTeam.crest,
        full.home
      ),
      away: team(
        m.awayTeam && m.awayTeam.name,
        m.awayTeam && m.awayTeam.shortName,
        m.awayTeam && m.awayTeam.crest,
        full.away
      ),
      venue: m.venue || null,
      matchday: Number.isInteger(m.matchday) ? m.matchday : null,
      lastUpdated: m.lastUpdated || null,
    };
  }

  return {
    name: 'football-data',
    label: 'football-data.org',
    // The free tier returns scores with a delay and the provider does not say
    // how long. The UI shows the time of the last update instead of claiming
    // "real time".
    liveIsDelayed: true,
    // A live poll every 45s stays well inside the free tier's 10 calls/minute.
    pollIntervalMs: 45000,
    delayNote: 'Scores on the free tier are delayed. football-data.org does not publish by how much.',

    async matchesByDateRange(fromISO, toISO) {
      const url = `${BASE}/matches?dateFrom=${fromISO}&dateTo=${toISO}`;
      const data = await getJson(url, headers);
      return (data.matches || []).map(mapMatch);
    },

    async liveMatches() {
      // v4 accepts IN_PLAY and PAUSED; "LIVE" is not a status it knows.
      const data = await getJson(`${BASE}/matches?status=IN_PLAY,PAUSED`, headers);
      return (data.matches || []).map(mapMatch);
    },

    async match(nativeId) {
      const data = await getJson(`${BASE}/matches/${encodeURIComponent(nativeId)}`, headers);
      return data && data.id ? mapMatch(data) : null;
    },

    async standings(code) {
      const data = await getJson(`${BASE}/competitions/${encodeURIComponent(code)}/standings`, headers);
      const table = (data.standings || []).find((s) => s.type === 'TOTAL') || (data.standings || [])[0];
      if (!table) return { competition: { code, name: code, emblem: null }, rows: [] };
      return {
        competition: {
          code: (data.competition && data.competition.code) || code,
          name: (data.competition && data.competition.name) || code,
          emblem: (data.competition && data.competition.emblem) || null,
        },
        rows: (table.table || []).map((r) => ({
          position: r.position,
          team: team(r.team && r.team.name, r.team && r.team.shortName, r.team && r.team.crest, null),
          played: r.playedGames,
          won: r.won,
          drawn: r.draw,
          lost: r.lost,
          goalsFor: r.goalsFor,
          goalsAgainst: r.goalsAgainst,
          goalDiff: Number.isInteger(r.goalDifference) ? r.goalDifference : (r.goalsFor || 0) - (r.goalsAgainst || 0),
          points: r.points,
          form: r.form || null,
        })),
      };
    },

    async topScorers(code) {
      const data = await getJson(`${BASE}/competitions/${encodeURIComponent(code)}/scorers?limit=10`, headers);
      const rows = (data.scorers || []).map((r) => ({
        player: (r.player && r.player.name) || 'Unknown',
        team: (r.team && (r.team.shortName || r.team.name)) || '',
        teamName: (r.team && r.team.name) || '',
        position: (r.player && r.player.position) || '',
        goals: r.goals || 0,
        assists: r.assists || 0,
        matches: r.playedMatches || null,
      }));
      return {
        competition: { code, name: (data.competition && data.competition.name) || code },
        rows,
      };
    },

    // football-data.org accepts one competition per call, so ask for each in turn.
    competitionCodes: competitions,
  };
}

/* ------------------------------------------------------------------ */
/* provider: api-football.com                                         */
/* ------------------------------------------------------------------ */

// API-Football identifies leagues by number. COMPETITIONS in .env uses the
// readable codes, so map them here. Check a code in the dashboard's ID list if
// a league returns nothing.
const AF_LEAGUE_IDS = {
  PL: 39, PD: 140, BL1: 78, SA: 135, FL1: 61, CL: 2,
  DED: 88, PPL: 94, ELC: 40, BSA: 71, WC: 1, EC: 4,
  ISL: 323,
};

function apiFootball(key, competitions, season) {
  const BASE = 'https://v3.football.api-sports.io';
  const headers = { 'x-apisports-key': key };

  const wantedIds = new Set();
  for (const code of competitions) {
    if (/^\d+$/.test(String(code))) wantedIds.add(String(code));
    else if (AF_LEAGUE_IDS[code]) wantedIds.add(String(AF_LEAGUE_IDS[code]));
    else console.warn(`[api-football] unknown competition code "${code}" - not filtering on it`);
  }

  function mapMatch(f) {
    const fixture = f.fixture || {};
    const st = fixture.status || {};
    const status = AF_STATUS[st.short] || 'SCHEDULED';
    const live = status === 'LIVE' || status === 'HT';
    const goals = f.goals || {};
    return {
      id: `af-${fixture.id}`,
      nativeId: String(fixture.id),
      provider: 'api-football',
      competition: {
        code: String((f.league && f.league.id) || ''),
        name: (f.league && f.league.name) || '',
        emblem: (f.league && f.league.logo) || null,
      },
      kickoff: fixture.date,
      status,
      minute: live ? (Number.isInteger(st.elapsed) ? st.elapsed : null) : null,
      home: team(f.teams && f.teams.home && f.teams.home.name, null, f.teams && f.teams.home && f.teams.home.logo, goals.home),
      away: team(f.teams && f.teams.away && f.teams.away.name, null, f.teams && f.teams.away && f.teams.away.logo, goals.away),
      venue: (fixture.venue && fixture.venue.name) || null,
      matchday: null,
      lastUpdated: null,
    };
  }

  // API-Football reports problems inside a 200 response, so check errors too.
  async function call(pathAndQuery) {
    const data = await getJson(`${BASE}${pathAndQuery}`, headers);
    const errors = data.errors;
    if (errors && !Array.isArray(errors) && Object.keys(errors).length > 0) {
      throw new Error(`api-football: ${JSON.stringify(errors)}`);
    }
    if (Array.isArray(errors) && errors.length > 0) {
      throw new Error(`api-football: ${errors.join('; ')}`);
    }
    return data.response || [];
  }

  function wanted(id) {
    // No usable filter means show everything rather than nothing.
    return wantedIds.size === 0 || wantedIds.has(String(id));
  }

  /** "PL" or "39" both work. */
  function leagueId(code) {
    if (/^\d+$/.test(String(code))) return String(code);
    return AF_LEAGUE_IDS[code] ? String(AF_LEAGUE_IDS[code]) : String(code);
  }

  return {
    name: 'api-football',
    label: 'API-Football',
    // API-Football updates live fixtures and events every 15 seconds, and says
    // so on its own site. That is as close to real time as this site needs.
    liveIsDelayed: false,
    pollIntervalMs: 15000,
    delayNote: 'Live scores update about every 15 seconds. Quota is the limit, not latency.',

    async matchesByDateRange(fromISO, toISO) {
      // api-football filters by single date, so walk the days in the window.
      const out = [];
      const start = new Date(`${fromISO}T00:00:00Z`);
      const end = new Date(`${toISO}T00:00:00Z`);
      for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        const day = d.toISOString().slice(0, 10);
        const rows = await call(`/fixtures?date=${day}&season=${season}`);
        out.push(...rows.filter((r) => wanted(r.league && r.league.id)).map(mapMatch));
      }
      return out;
    },

    async liveMatches() {
      const rows = await call('/fixtures?live=all');
      return rows.filter((r) => wanted(r.league && r.league.id)).map(mapMatch);
    },

    async match(nativeId) {
      const rows = await call(`/fixtures?id=${encodeURIComponent(nativeId)}`);
      return rows.length ? mapMatch(rows[0]) : null;
    },

    async topScorers(code) {
      const rows = await call(
        `/players/topscorers?league=${encodeURIComponent(leagueId(code))}&season=${season}`
      );
      const out = rows.map((r) => {
        const stat = (r.statistics && r.statistics[0]) || {};
        return {
          player: (r.player && r.player.name) || 'Unknown',
          team: (stat.team && stat.team.name) || '',
          teamName: (stat.team && stat.team.name) || '',
          position: (stat.games && stat.games.position) || '',
          goals: (stat.goals && stat.goals.total) || 0,
          assists: (stat.goals && stat.goals.assists) || 0,
          matches: (stat.games && stat.games.appearences) || null,
        };
      });
      return { competition: { code, name: code }, rows: out };
    },

    async standings(code) {
      const rows = await call(`/standings?league=${encodeURIComponent(leagueId(code))}&season=${season}`);
      const league = rows[0] && rows[0].league;
      if (!league) return { competition: { code, name: code, emblem: null }, rows: [] };
      const groups = league.standings || [];
      const flat = groups.find((g) => Array.isArray(g) && g.length > 0) || [];
      return {
        competition: { code: String(league.id), name: league.name, emblem: league.logo || null },
        rows: flat.map((r) => ({
          position: r.rank,
          team: team(r.team && r.team.name, null, r.team && r.team.logo, null),
          played: r.all && r.all.played,
          won: r.all && r.all.win,
          drawn: r.all && r.all.draw,
          lost: r.all && r.all.lose,
          goalsFor: r.all && r.all.goals && r.all.goals.for,
          goalsAgainst: r.all && r.all.goals && r.all.goals.against,
          goalDiff: r.goalsDiff,
          points: r.points,
          form: r.form || null,
        })),
      };
    },

    competitionCodes: competitions,
  };
}

/* ------------------------------------------------------------------ */
/* factory                                                            */
/* ------------------------------------------------------------------ */

/**
 * @param {object} cfg  { provider, footballDataKey, apiFootballKey, competitions, season }
 * @returns provider object, or null when there is no usable key.
 */
function createProvider(cfg) {
  const competitions = cfg.competitions || [];

  if (cfg.provider === 'api-football' && cfg.apiFootballKey) {
    return apiFootball(cfg.apiFootballKey, competitions, cfg.season);
  }
  if (cfg.provider === 'football-data' && cfg.footballDataKey) {
    return footballData(cfg.footballDataKey, competitions);
  }

  // A key for the other provider is better than nothing.
  if (cfg.apiFootballKey) return apiFootball(cfg.apiFootballKey, competitions, cfg.season);
  if (cfg.footballDataKey) return footballData(cfg.footballDataKey, competitions);

  return null;
}

module.exports = { createProvider, getJson };
