'use strict';

/**
 * Writes data/transfers.json and data/highlights.json.
 * Run: node tools/seed-extra.js
 *
 * Player names and fees are invented. The league code on each row is what the
 * filter on the transfers page uses.
 */

const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, '..', 'data');
const NOW = new Date();

function dayAgo(n) {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

const LEAGUE_NAME = {
  PL: 'Premier League',
  PD: 'La Liga',
  SA: 'Serie A',
  BL1: 'Bundesliga',
  FL1: 'Ligue 1',
  ISL: 'Indian Super League',
  CL: 'Champions League',
};

const rows = [
  ['Rúben Salgado', 'CM', 23, 'Sporting CP', 'Arsenal', '£48m', 'permanent', 'advanced', 0, 'Medical booked. Structured with add-ons.', 'Club brief', 'PL'],
  ['Tom Whitfield', 'LB', 25, 'Brighton', 'Manchester United', '£34m', 'permanent', 'rumour', 1, 'Two bids rejected. Brighton want a replacement first.', 'Reports', 'PL'],
  ['Iker Mendieta', 'ST', 21, 'Real Sociedad', 'Liverpool', '£62m', 'permanent', 'advanced', 1, 'Release clause met. Announcement expected this week.', 'Club brief', 'PL'],
  ['Noah Berg', 'CB', 27, 'Freiburg', 'Newcastle', '£28m', 'permanent', 'done', 2, 'Four-year deal. Third signing of the window.', 'Club statement', 'PL'],
  ['Emeka Okonkwo', 'RW', 22, 'Genk', 'Crystal Palace', '£19m', 'permanent', 'done', 2, 'Signed as a replacement for the injured first-choice winger.', 'Club statement', 'PL'],
  ['Lucas Duarte', 'DM', 29, 'Benfica', 'Aston Villa', 'loan', 'loan', 'advanced', 3, 'Loan with an option, triggered by appearances.', 'Reports', 'PL'],
  ['Andrés Vidal', 'AM', 24, 'Villarreal', 'Atlético Madrid', '£55m', 'permanent', 'rumour', 0, 'Villarreal say he is not for sale. Atlético say otherwise.', 'Reports', 'PD'],
  ['Marco Rossi', 'ST', 31, 'Lazio', 'Sevilla', 'free', 'permanent', 'done', 1, 'Contract terminated by mutual consent, signed until 2028.', 'Club statement', 'PD'],
  ['Kai Fischer', 'GK', 26, 'Mainz 05', 'Valencia', '£9m', 'permanent', 'advanced', 2, 'Second-choice keeper moving for regular football.', 'Reports', 'PD'],
  ['Yusuf Demir', 'LB', 23, 'Galatasaray', 'Real Betis', '£14m', 'permanent', 'failed', 3, 'Talks collapsed over the payment schedule.', 'Reports', 'PD'],
  ['Dhruv Chhetri', 'CM', 22, 'Punjab FC', 'Bengaluru FC', 'undisclosed', 'permanent', 'done', 1, 'One of the ISL\u2019s most promising midfielders moves south.', 'Club statement', 'ISL'],
  ['Sahal Samad', 'AM', 25, 'Kerala Blasters', 'Mohun Bagan', 'undisclosed', 'permanent', 'rumour', 0, 'Blasters insist he is staying. Two clubs have asked.', 'Reports', 'ISL'],
  ['Adil Khan', 'CB', 28, 'Odisha FC', 'Mumbai City', 'undisclosed', 'permanent', 'advanced', 2, 'Medical scheduled for Thursday.', 'Club brief', 'ISL'],
  ['Rahul Nair', 'ST', 20, 'Kerala Blasters', 'FC Goa', 'loan', 'loan', 'done', 4, 'Season-long loan for regular starts.', 'Club statement', 'ISL'],
  ['Nico Keller', 'CB', 26, 'Union Berlin', 'Bayer Leverkusen', '£22m', 'permanent', 'advanced', 1, 'Leverkusen want cover before the Champions League restart.', 'Reports', 'BL1'],
  ['Tariq Haddad', 'RW', 24, 'Strasbourg', 'Lyon', '£26m', 'permanent', 'rumour', 2, 'Lyon need a sale first. Strasbourg will not wait long.', 'Reports', 'FL1'],
  ['Owen Price', 'CM', 30, 'Everton', 'Rennes', '£7m', 'permanent', 'done', 3, 'A short-term fix for a midfield that has lost two players.', 'Club statement', 'FL1'],
  ['Felix Brandt', 'ST', 27, 'Wolfsburg', 'Milan', '£41m', 'permanent', 'failed', 4, 'Milan walked away after the asking price rose twice.', 'Reports', 'SA'],
];

const transfers = {
  _comment:
    'TRANSFERS. One row per deal or rumour. league is the filter key. status drives the colour of the badge: done, advanced, rumour, failed. Player names and fees here are invented for the demo.',
  transfers: rows.map((r, i) => ({
    id: `t-${String(i + 1).padStart(3, '0')}`,
    player: r[0],
    position: r[1],
    age: r[2],
    from: r[3],
    to: r[4],
    fee: r[5],
    type: r[6],
    status: r[7],
    date: dayAgo(r[8]),
    note: r[9],
    source: r[10],
    league: r[11],
    leagueName: LEAGUE_NAME[r[11]],
  })),
};

const highlights = {
  _comment:
    'HIGHLIGHTS. These cards link out to the official video on YouTube. We never host or embed the footage itself. Put a YouTube id in videoId to show a real thumbnail; leave it empty and the card links to the channel instead.',
  highlights: [
    ['Every goal from matchday 18', 'PL', 'Premier League', 'https://www.youtube.com/@premierleague', 0, 'hl-1'],
    ['Champions League: the best of the league phase', 'CL', 'UEFA', 'https://www.youtube.com/@UEFA', 1, 'hl-2'],
    ['Arsenal 3-1 Aston Villa: extended highlights', 'PL', 'Arsenal', 'https://www.youtube.com/@Arsenal', 1, 'hl-3'],
    ['Kerala Blasters 2-1 Bengaluru: the Kochi comeback', 'ISL', 'Indian Super League', 'https://www.youtube.com/@IndianSuperLeague', 2, 'hl-4'],
    ['Atalanta 2-0 Milan: the press, in full', 'SA', 'Serie A', 'https://www.youtube.com/@SerieA', 2, 'hl-5'],
    ['El Clásico: all the goals', 'PD', 'LaLiga', 'https://www.youtube.com/@LaLiga', 3, 'hl-6'],
    ['Der Klassiker: Bayern 2-2 Dortmund', 'BL1', 'Bundesliga', 'https://www.youtube.com/@Bundesliga', 3, 'hl-1'],
    ['PSG 4-0 Marseille: Classique highlights', 'FL1', 'Ligue 1', 'https://www.youtube.com/@Ligue1', 4, 'hl-2'],
    ['The 90th-minute winners of the month', 'PL', 'Premier League', 'https://www.youtube.com/@premierleague', 5, 'hl-3'],
    ['ISL: every goal from the weekend', 'ISL', 'Indian Super League', 'https://www.youtube.com/@IndianSuperLeague', 6, 'hl-5'],
  ].map((h, i) => ({
    id: `h-${String(i + 1).padStart(3, '0')}`,
    title: h[0],
    competition: h[1],
    channel: h[2],
    channelUrl: h[3],
    videoId: '',
    date: dayAgo(h[4]),
    cover: h[5],
  })),
};

fs.writeFileSync(path.join(DATA, 'transfers.json'), JSON.stringify(transfers, null, 2) + '\n');
fs.writeFileSync(path.join(DATA, 'highlights.json'), JSON.stringify(highlights, null, 2) + '\n');
console.log(`transfers: ${transfers.transfers.length}, highlights: ${highlights.highlights.length}`);
