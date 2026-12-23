'use strict';

/**
 * Builds the demo data set in data/.
 *
 * Run: node tools/seed.js
 *
 * Everything is fictional. The point is that the numbers are internally
 * consistent: points, goal difference, positions and form are all computed
 * from the same win/draw/loss row, so the printed table can never disagree
 * with itself. Dates are slid to the day you build, so the demo never looks
 * like last month's paper.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data');

/* ---------------------------------------------------------------- */
/* deterministic random, so a rebuild gives the same numbers         */
/* ---------------------------------------------------------------- */

let seed = 20261223;
function rnd() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
function pick(list) {
  return list[Math.floor(rnd() * list.length)];
}
function int(min, max) {
  return min + Math.floor(rnd() * (max - min + 1));
}

/* ---------------------------------------------------------------- */
/* the clubs                                                         */
/* ---------------------------------------------------------------- */

const LEAGUES = [
  { code: 'PL', name: 'Premier League', country: 'England', matches: 17, teams: [
    ['Arsenal', 'Arsenal', 'Emirates Stadium'],
    ['Liverpool', 'Liverpool', 'Anfield'],
    ['Manchester City', 'Man City', 'Etihad Stadium'],
    ['Aston Villa', 'Aston Villa', 'Villa Park'],
    ['Chelsea', 'Chelsea', 'Stamford Bridge'],
    ['Newcastle United', 'Newcastle', "St James' Park"],
    ['Tottenham Hotspur', 'Spurs', 'Tottenham Hotspur Stadium'],
    ['Brighton & Hove Albion', 'Brighton', 'Amex Stadium'],
    ['Brentford', 'Brentford', 'Gtech Community Stadium'],
    ['Manchester United', 'Man Utd', 'Old Trafford'],
    ['Everton', 'Everton', 'Hill Dickinson Stadium'],
    ['Fulham', 'Fulham', 'Craven Cottage'],
    ['Crystal Palace', 'Palace', 'Selhurst Park'],
    ['West Ham United', 'West Ham', 'London Stadium'],
  ] },
  { code: 'PD', name: 'La Liga', country: 'Spain', matches: 16, teams: [
    ['Real Madrid', 'Real Madrid', 'Santiago Bernabéu'],
    ['Barcelona', 'Barcelona', 'Spotify Camp Nou'],
    ['Atlético Madrid', 'Atlético', 'Metropolitano'],
    ['Athletic Club', 'Athletic', 'San Mamés'],
    ['Villarreal', 'Villarreal', 'La Cerámica'],
    ['Real Sociedad', 'Real Sociedad', 'Reale Arena'],
    ['Real Betis', 'Betis', 'Benito Villamarín'],
    ['Sevilla', 'Sevilla', 'Ramón Sánchez-Pizjuán'],
    ['Valencia', 'Valencia', 'Mestalla'],
    ['Girona', 'Girona', 'Montilivi'],
    ['Celta Vigo', 'Celta', 'Balaídos'],
    ['Osasuna', 'Osasuna', 'El Sadar'],
  ] },
  { code: 'SA', name: 'Serie A', country: 'Italy', matches: 15, teams: [
    ['Inter', 'Inter', 'San Siro'],
    ['Napoli', 'Napoli', 'Diego Armando Maradona'],
    ['Milan', 'Milan', 'San Siro'],
    ['Atalanta', 'Atalanta', 'Gewiss Stadium'],
    ['Juventus', 'Juventus', 'Allianz Stadium'],
    ['Roma', 'Roma', 'Stadio Olimpico'],
    ['Lazio', 'Lazio', 'Stadio Olimpico'],
    ['Fiorentina', 'Fiorentina', 'Artemio Franchi'],
    ['Bologna', 'Bologna', "Renato Dall'Ara"],
    ['Torino', 'Torino', 'Olimpico Grande Torino'],
    ['Como', 'Como', 'Giuseppe Sinigaglia'],
    ['Genoa', 'Genoa', 'Luigi Ferraris'],
  ] },
  { code: 'BL1', name: 'Bundesliga', country: 'Germany', matches: 13, teams: [
    ['Bayern München', 'Bayern', 'Allianz Arena'],
    ['Bayer Leverkusen', 'Leverkusen', 'BayArena'],
    ['Borussia Dortmund', 'Dortmund', 'Signal Iduna Park'],
    ['RB Leipzig', 'Leipzig', 'Red Bull Arena'],
    ['Eintracht Frankfurt', 'Frankfurt', 'Deutsche Bank Park'],
    ['VfB Stuttgart', 'Stuttgart', 'MHPArena'],
    ['SC Freiburg', 'Freiburg', 'Europa-Park Stadion'],
    ['VfL Wolfsburg', 'Wolfsburg', 'Volkswagen Arena'],
    ['Mainz 05', 'Mainz', 'Mewa Arena'],
    ['Werder Bremen', 'Bremen', 'Weserstadion'],
    ['Union Berlin', 'Union', 'Alte Försterei'],
    ['Borussia Mönchengladbach', 'Gladbach', 'Borussia-Park'],
  ] },
  { code: 'FL1', name: 'Ligue 1', country: 'France', matches: 15, teams: [
    ['Paris Saint-Germain', 'PSG', 'Parc des Princes'],
    ['Marseille', 'Marseille', 'Vélodrome'],
    ['Monaco', 'Monaco', 'Louis II'],
    ['Lille', 'Lille', 'Pierre-Mauroy'],
    ['Lyon', 'Lyon', 'Groupama Stadium'],
    ['Nice', 'Nice', 'Allianz Riviera'],
    ['Lens', 'Lens', 'Bollaert-Delelis'],
    ['Rennes', 'Rennes', 'Roazhon Park'],
    ['Strasbourg', 'Strasbourg', 'Meinau'],
    ['Nantes', 'Nantes', 'La Beaujoire'],
    ['Toulouse', 'Toulouse', 'Stadium de Toulouse'],
    ['Brest', 'Brest', 'Francis-Le Blé'],
  ] },
  { code: 'ISL', name: 'Indian Super League', country: 'India', matches: 11, teams: [
    ['Mohun Bagan', 'Mohun Bagan', 'Salt Lake Stadium'],
    ['Bengaluru FC', 'Bengaluru', 'Sree Kanteerava'],
    ['Kerala Blasters', 'Blasters', 'Jawaharlal Nehru Stadium, Kochi'],
    ['Mumbai City', 'Mumbai City', 'Mumbai Football Arena'],
    ['FC Goa', 'Goa', 'Fatorda'],
    ['Odisha FC', 'Odisha', 'Kalinga Stadium'],
    ['Chennaiyin FC', 'Chennaiyin', 'Jawaharlal Nehru Stadium, Chennai'],
    ['Jamshedpur FC', 'Jamshedpur', 'JRD Tata Sports Complex'],
    ['NorthEast United', 'NorthEast', 'Indira Gandhi Athletic Stadium'],
    ['Punjab FC', 'Punjab', 'Jawaharlal Nehru Stadium, Delhi'],
    ['East Bengal', 'East Bengal', 'Salt Lake Stadium'],
    ['Mohammedan SC', 'Mohammedan', 'Naihati Stadium'],
  ] },
];

const EUROPE = { code: 'CL', name: 'UEFA Champions League', country: 'Europe' };

/* ---------------------------------------------------------------- */
/* tables: build a plausible season, then compute every derived cell */
/* ---------------------------------------------------------------- */

function buildTable(league) {
  const played = league.matches;
  const n = league.teams.length;

  // strength falls off down the list, with a wobble so it is not a straight line
  const rows = league.teams.map((t, i) => {
    const strength = 1 - i / (n + 2) + (rnd() - 0.5) * 0.12;
    const won = Math.max(1, Math.min(played - 1, Math.round(played * (0.28 + strength * 0.42))));
    const drawn = Math.max(0, Math.min(played - won, Math.round(played * (0.12 + (1 - strength) * 0.28))));
    const lost = played - won - drawn;
    const goalsFor = Math.max(8, Math.round(played * (0.7 + strength * 1.15) + int(-4, 4)));
    const goalsAgainst = Math.max(6, Math.round(played * (1.55 - strength * 0.85) + int(-4, 4)));
    return { team: t, won, drawn, lost, goalsFor, goalsAgainst };
  });

  rows.forEach((r) => {
    r.points = r.won * 3 + r.drawn;
    r.played = played;
    r.goalDiff = r.goalsFor - r.goalsAgainst;
  });

  rows.sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor);

  rows.forEach((r, i) => {
    r.position = i + 1;
    // the form line is built from the club's actual record, then shuffled, so
    // it can never contradict the W/D/L columns beside it
    const results = [
      ...Array(r.won).fill('W'),
      ...Array(r.drawn).fill('D'),
      ...Array(r.lost).fill('L'),
    ];
    for (let k = results.length - 1; k > 0; k--) {
      const j = Math.floor(rnd() * (k + 1));
      [results[k], results[j]] = [results[j], results[k]];
    }
    r.form = results.slice(-5).join(',');
  });

  return rows;
}

/* ---------------------------------------------------------------- */
/* dates: slid to the day of the build                               */
/* ---------------------------------------------------------------- */

const NOW = new Date();
function at(dayOffset, hourUTC, minute = 0) {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() + dayOffset);
  d.setUTCHours(hourUTC, minute, 0, 0);
  return d.toISOString();
}

/* ---------------------------------------------------------------- */
/* matches                                                           */
/* ---------------------------------------------------------------- */

function makeMatches(league, table) {
  const teams = table.map((r) => r.team);
  const rows = [];
  let n = 0;
  const comp = { code: league.code, name: league.name, emblem: null };

  function match(status, dayOffset, hour, homeIdx, awayIdx, minute, score) {
    n += 1;
    const home = teams[homeIdx % teams.length];
    const away = teams[(awayIdx + 1) % teams.length];
    rows.push({
      id: `${league.code.toLowerCase()}-${9000 + n}`,
      provider: 'sample',
      competition: comp,
      kickoff: at(dayOffset, hour),
      status,
      minute: minute || null,
      home: { name: home[0], shortName: home[1], crest: null, score: score ? score[0] : null },
      away: { name: away[0], shortName: away[1], crest: null, score: score ? score[1] : null },
      venue: home[2],
      matchday: league.matches + 1,
    });
  }

  // a realistic matchday: a handful in play, not the whole continent
  const liveCount = { PL: 2, ISL: 2, PD: 1, SA: 1 }[league.code] || 0;
  for (let i = 0; i < liveCount; i++) {
    const minute = [67, 23, 54, 38][i % 4];
    match('LIVE', 0, 12 + i, i * 3, i * 3 + 4, minute, [int(0, 2), int(0, 2)]);
  }
  if (league.code === 'BL1' || league.code === 'SA') {
    match('HT', 0, 13, 5, 9, 45, [int(0, 1), int(0, 1)]);
  }

  // one result and one fixture for every club, so no team page is ever empty
  const half = Math.floor(teams.length / 2);
  for (let i = 0; i < half; i++) {
    match('FT', -(1 + (i % 3)), 14 + (i % 4), i, i + half, null, [int(0, 3), int(0, 3)]);
  }
  for (let i = 0; i < half; i++) {
    match('SCHEDULED', 1 + (i % 4), [12, 15, 17, 20][i % 4], i + half, i, null, null);
  }

  return rows;
}


/* ---------------------------------------------------------------- */
/* scorers                                                           */
/* ---------------------------------------------------------------- */

const FIRST = ['Rúben', 'Tom', 'Iker', 'Noah', 'Lucas', 'Emeka', 'Andrés', 'Kai', 'Marco', 'Yusuf',
  'Dhruv', 'Sahal', 'Adil', 'Rahul', 'Ishan', 'João', 'Felix', 'Nico', 'Tariq', 'Owen'];
const LAST = ['Salgado', 'Whitfield', 'Mendieta', 'Berg', 'Duarte', 'Okonkwo', 'Vidal', 'Fischer',
  'Rossi', 'Demir', 'Chhetri', 'Samad', 'Khan', 'Nair', 'Pandita', 'Ferreira', 'Brandt', 'Keller',
  'Haddad', 'Price'];

function makeScorers(league, table) {
  const out = [];
  const used = new Set();
  for (let i = 0; i < 8; i++) {
    let name = `${pick(FIRST)} ${pick(LAST)}`;
    let guard = 0;
    while (used.has(name) && guard++ < 20) name = `${pick(FIRST)} ${pick(LAST)}`;
    used.add(name);
    const row = table[Math.min(table.length - 1, i + int(0, 2))];
    out.push({
      player: name,
      team: row.team[1],
      teamName: row.team[0],
      position: pick(['ST', 'ST', 'LW', 'RW', 'AM', 'CM']),
      goals: Math.max(4, 16 - i * 2 + int(-1, 1)),
      assists: int(1, 7),
      matches: league.matches,
    });
  }
  out.sort((a, b) => b.goals - a.goals || b.assists - a.assists);
  return out;
}

/* ---------------------------------------------------------------- */
/* assemble                                                          */
/* ---------------------------------------------------------------- */

const sample = {
  _comment: 'DEMO DATA. Every number here is made up so the site works without a key. Standings, points and goal difference are computed, not typed, so the table always adds up. Rebuild with: node tools/seed.js',
  defaultCompetition: 'PL',
  updatedAt: new Date().toISOString(),
  competitions: [...LEAGUES.map((l) => ({ code: l.code, name: l.name, country: l.country })), { code: 'CL', name: EUROPE.name, country: EUROPE.country }],
  matches: [],
  standings: {},
  scorers: {},
  teams: {},
};

for (const league of LEAGUES) {
  const table = buildTable(league);
  sample.matches.push(...makeMatches(league, table));
  sample.standings[league.code] = {
    competition: { code: league.code, name: league.name, emblem: null },
    matchday: league.matches,
    rows: table.map((r) => ({
      position: r.position,
      team: { name: r.team[0], shortName: r.team[1], crest: null },
      played: r.played,
      won: r.won,
      drawn: r.drawn,
      lost: r.lost,
      goalsFor: r.goalsFor,
      goalsAgainst: r.goalsAgainst,
      goalDiff: r.goalDiff,
      points: r.points,
      form: r.form,
    })),
  };
  sample.scorers[league.code] = {
    competition: { code: league.code, name: league.name },
    rows: makeScorers(league, table),
  };
}

// one Champions League night, no table in the demo
const clMatches = [
  { id: 'cl-8001', competition: EUROPE, status: 'LIVE', minute: 71, home: ['Barcelona', 'Barcelona', 'Estadi Olímpic'], away: ['Bayern München', 'Bayern', 'Allianz Arena'], score: [2, 2], kickoff: at(0, 19) },
  { id: 'cl-8002', competition: EUROPE, status: 'FT', minute: null, home: ['Inter', 'Inter', 'San Siro'], away: ['PSG', 'PSG', 'Parc des Princes'], score: [1, 0], kickoff: at(-1, 19) },
  { id: 'cl-8003', competition: EUROPE, status: 'SCHEDULED', minute: null, home: ['Arsenal', 'Arsenal', 'Emirates Stadium'], away: ['Atlético Madrid', 'Atlético', 'Metropolitano'], score: null, kickoff: at(2, 19) },
  { id: 'cl-8004', competition: EUROPE, status: 'SCHEDULED', minute: null, home: ['Real Madrid', 'Real Madrid', 'Bernabéu'], away: ['Borussia Dortmund', 'Dortmund', 'Signal Iduna Park'], score: null, kickoff: at(3, 19) },
];
for (const m of clMatches) {
  sample.matches.push({
    id: m.id,
    provider: 'sample',
    competition: { code: EUROPE.code, name: EUROPE.name, emblem: null },
    kickoff: m.kickoff,
    status: m.status,
    minute: m.minute,
    home: { name: m.home[0], shortName: m.home[1], crest: null, score: m.score ? m.score[0] : null },
    away: { name: m.away[0], shortName: m.away[1], crest: null, score: m.score ? m.score[1] : null },
    venue: m.home[2],
    matchday: 6,
  });
}

// a team index the team page can read: league, form, fixtures
for (const league of LEAGUES) {
  const rows = sample.standings[league.code].rows;
  for (const r of rows) {
    const slug = r.team.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    sample.teams[slug] = {
      slug,
      name: r.team.name,
      shortName: r.team.shortName,
      league: league.code,
      leagueName: league.name,
      venue: (league.teams.find((t) => t[0] === r.team.name) || [])[2] || null,
      position: r.position,
      points: r.points,
      played: r.played,
      won: r.won,
      drawn: r.drawn,
      lost: r.lost,
      form: r.form,
      goalsFor: r.goalsFor,
      goalsAgainst: r.goalsAgainst,
    };
  }
}

sample.matches.sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));

fs.writeFileSync(path.join(DATA, 'sample.json'), JSON.stringify(sample, null, 2) + '\n');

const live = sample.matches.filter((m) => m.status === 'LIVE' || m.status === 'HT').length;
console.log(`sample.json: ${sample.matches.length} matches (${live} live), ${Object.keys(sample.standings).length} tables, ${Object.keys(sample.teams).length} teams`);
