/** One club: position, form, fixtures, and the players putting the ball in. */

import {
  api,
  esc,
  initials,
  dayLabel,
  kickoffTime,
  competitionName,
  getFavourite,
  isFavourite,
  mountFavButtons,
  slugify,
  emptyState,
} from './common.js';
import { matchRowHtml, standingsTableHtml, formPips, scorersHtml, fillBars } from './cards.js';
import { boot } from './page.js';

const params = new URLSearchParams(window.location.search);
const slug = params.get('t') || '';

const headEl = document.getElementById('team-head');

async function resolveTeam() {
  const bundle = window.PITCHSIDE_DATA;
  if (bundle && bundle.teams && bundle.teams[slug]) return bundle.teams[slug];

  // live mode: look through the tables the server knows about
  const status = await api('/api/status').catch(() => null);
  const leagues = (status && status.competitions) || ['PL', 'PD', 'SA', 'BL1', 'FL1', 'ISL'];
  for (const code of leagues) {
    const res = await api(`/api/standings?competition=${encodeURIComponent(code)}`).catch(() => null);
    const table = res && res.standings;
    if (!table || !table.rows) continue;
    const row = table.rows.find((r) => slugify(r.team.name) === slug);
    if (row) {
      return {
        slug,
        name: row.team.name,
        shortName: row.team.shortName || row.team.name,
        league: code,
        leagueName: competitionName(code),
        position: row.position,
        points: row.points,
        played: row.played,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        form: row.form,
      };
    }
  }
  return null;
}

function headHtml(team) {
  return `
    <div class="team-head">
      <span class="team-mono" aria-hidden="true">${esc(initials(team.name))}</span>
      <div class="team-title">
        <h1>${esc(team.name)}</h1>
        <div class="sub">${esc(competitionName(team.league, team.leagueName))}${
    team.position ? ` &middot; ${team.position}${ordinal(team.position)} &middot; ${team.points} pts` : ''
  }</div>
      </div>
      <button class="fav-btn" type="button" data-fav="${esc(team.slug)}" data-fav-name="${esc(team.name)}" data-fav-league="${esc(
    team.league
  )}" aria-pressed="${isFavourite(team.slug)}">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.1L12 17l-5.6 3 1.3-6.1L3 9.6l6.3-.7L12 3z"/></svg>
        <span data-fav-label>${isFavourite(team.slug) ? 'Your club' : 'Make it your club'}</span>
      </button>
    </div>`;
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

function statsHtml(team) {
  const cells = [
    ['Played', team.played],
    ['Won', team.won ?? '-'],
    ['Drawn', team.drawn ?? '-'],
    ['Lost', team.lost ?? '-'],
    ['Scored', team.goalsFor],
    ['Conceded', team.goalsAgainst],
    ['Points', team.points],
  ];
  return `
    <dl class="stats-band" style="grid-template-columns:repeat(2,1fr);margin-top:0">
      ${cells
        .map(
          ([label, value]) =>
            `<div class="stat" style="padding:10px 10px 11px"><dt>${esc(label)}</dt><dd style="font-size:22px">${
              value == null ? '-' : esc(value)
            }</dd></div>`
        )
        .join('')}
    </dl>
    <div style="margin-top:12px">${formPips(team.form)}</div>
    <p class="panel-note" style="margin-top:8px">Last five, newest on the right.</p>`;
}

async function main() {
  await boot();
  const team = await resolveTeam();

  if (!team) {
    headEl.innerHTML = `<div class="page-head"><span class="page-kicker">Club</span><h1 class="page-title">Not found</h1>
      <p class="page-dek">No club matches <code>${esc(slug)}</code>. Pick one from the <a class="link-more" href="tables.html">tables</a>.</p></div>`;
    return;
  }

  document.title = `${team.name} - Pitchside`;
  headEl.innerHTML = headHtml(team);
  // the button is injected after boot(), so wire it now
  mountFavButtons();
  document.getElementById('team-stats').innerHTML = statsHtml(team);

  // fixtures and results
  const res = await api('/api/matches?view=today').catch(() => ({ matches: [] }));
  const all = res.matches || [];
  const mine = all.filter((m) => slugify(m.home.name) === team.slug || slugify(m.away.name) === team.slug);
  const upcoming = mine.filter((m) => m.status === 'SCHEDULED').sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
  const results = mine.filter((m) => m.status === 'FT').sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff));

  document.getElementById('team-fixtures').innerHTML = upcoming.length
    ? upcoming.map((m) => matchRowHtml(m, { showCompetition: true })).join('')
    : emptyState('No fixtures in the sample window', 'The demo covers about a week either side of today.');
  document.querySelector('[data-team-fixtures-note]').textContent = upcoming.length
    ? `${esc(dayLabel(upcoming[0].kickoff))}, ${esc(kickoffTime(upcoming[0].kickoff))} next`
    : '';

  document.getElementById('team-results').innerHTML = results.length
    ? results.map((m) => matchRowHtml(m, { showCompetition: true })).join('')
    : emptyState('No results yet');

  // key players from this league's scorer list
  const scorersRes = await api(`/api/scorers?competition=${encodeURIComponent(team.league)}`).catch(() => null);
  const scorers = scorersRes && scorersRes.scorers;
  if (scorers && scorers.rows) {
    const mineScorers = scorers.rows.filter(
      (r) => slugify(r.teamName || r.team) === team.slug || r.team === team.shortName
    );
    const pool = mineScorers.length ? mineScorers : scorers.rows.slice(0, 4);
    const heading = document.querySelector('#team-players').previousElementSibling;
    if (heading && !mineScorers.length) heading.innerHTML = '<h2>League leading scorers</h2><span class="note-inline">Goals</span>';
    document.getElementById('team-players').innerHTML = scorersHtml({ rows: pool }, { limit: 5 });
    fillBars();
  } else {
    document.getElementById('team-players').innerHTML = emptyState('No player data', 'The demo bundles scorers for league teams only.');
  }

  // the table, with this club marked
  const tableRes = await api(`/api/standings?competition=${encodeURIComponent(team.league)}`).catch(() => null);
  const table = tableRes && tableRes.standings;
  document.getElementById('team-table').innerHTML = table
    ? standingsTableHtml(table, { favourite: team.slug, showForm: false })
    : emptyState('No table');

  document.addEventListener('fav:change', (e) => {
    const label = document.querySelector('[data-fav-label]');
    if (label) label.textContent = e.detail ? 'Your club' : 'Make it your club';
  });
}

main();
