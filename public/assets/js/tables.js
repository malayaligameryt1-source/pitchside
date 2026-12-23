/** League tables, banded, with the top scorers beside them. */

import { api, esc, competitionName, getFavourite, emptyState, slugify } from './common.js';
import { standingsTableHtml, bandKeyHtml, formGuideHtml, formFromMatches, fillBars } from './cards.js';
import { boot } from './page.js';

const FALLBACK = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'ISL'];

const state = { leagues: FALLBACK, league: null, cache: new Map() };

const segEl = document.querySelector('[data-league-filter]');
const tableEl = document.getElementById('table-mount');
const keyEl = document.getElementById('band-key');
const noteEl = document.querySelector('[data-table-note]');
const scorersEl = document.getElementById('scorers-mount');
const scorersNote = document.querySelector('[data-scorers-note]');
const linksEl = document.getElementById('table-links');

function buildFilter() {
  segEl.innerHTML = state.leagues
    .map(
      (code) =>
        `<button class="seg" type="button" data-league="${esc(code)}" aria-pressed="${state.league === code}">${esc(
          competitionName(code)
        )}</button>`
    )
    .join('');
}

async function show(code) {
  state.league = code;
  buildFilter();
  const fav = (getFavourite() || {}).slug || null;
  tableEl.innerHTML = '<div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div>';
  scorersEl.innerHTML = '';

  let table = null;
  let matches = [];
  try {
    const [t, m] = await Promise.all([
      api(`/api/standings?competition=${encodeURIComponent(code)}`),
      api('/api/matches?view=all').catch(() => ({ matches: [] })),
    ]);
    table = t.standings;
    matches = m.matches || [];
  } catch {
    table = null;
  }

  if (!table || !table.rows || !table.rows.length) {
    tableEl.innerHTML = emptyState(
      'No table for this competition',
      'Cup competitions do not publish a league table. Try a domestic league.'
    );
    keyEl.innerHTML = '';
    noteEl.textContent = '';
  } else {
    tableEl.innerHTML = standingsTableHtml(table, { favourite: fav });
    keyEl.innerHTML = bandKeyHtml(table.competition.code);
    noteEl.textContent = table.matchday
      ? `After matchday ${table.matchday}. Positions are ordered by points, then goal difference, then goals scored.`
      : 'Positions are ordered by points, then goal difference, then goals scored.';
  }

  const guide = formFromMatches(matches, code);
  if (guide.length) {
    scorersEl.innerHTML = formGuideHtml(guide, { limit: 10 });
    fillBars();
    scorersNote.textContent = `Last five in ${competitionName(code)}`;
  } else {
    scorersEl.innerHTML = emptyState('No form yet', 'It fills in as matches finish.');
    scorersNote.textContent = '';
  }

  if (table && table.rows) {
    linksEl.innerHTML = table.rows
      .slice(0, 6)
      .map(
        (r) =>
          `<a class="side-story" href="team.html?t=${encodeURIComponent(slugify(r.team.name))}" style="padding:8px 0">
             <span class="side-kicker">${r.position}. ${esc(r.points)} pts</span>
             <h3 style="font-size:17px;margin-top:2px">${esc(r.team.name)}</h3>
           </a>`
      )
      .join('');
  } else {
    linksEl.innerHTML = '';
  }

  try {
    history.replaceState(null, '', `?league=${encodeURIComponent(code)}`);
  } catch {
    /* file:// or a host that dislikes it: not worth failing over */
  }
}

async function main() {
  const { status } = await boot();

  if (status && status.mode === 'api' && Array.isArray(status.competitions) && status.competitions.length) {
    state.leagues = status.competitions.filter((c) => c !== 'CL');
  } else if (window.PITCHSIDE_DATA && window.PITCHSIDE_DATA.standings) {
    state.leagues = Object.keys(window.PITCHSIDE_DATA.standings);
  } else if (status && status.mode === 'sample') {
    // the bundled demo covers the ISL as well; football-data.org does not
    state.leagues = FALLBACK;
  } else if (status && Array.isArray(status.competitions) && status.competitions.length) {
    state.leagues = status.competitions.filter((c) => c !== 'CL');
  }

  const wanted = new URLSearchParams(window.location.search).get('league');
  const start = state.leagues.includes(wanted) ? wanted : state.leagues[0];
  await show(start);

  segEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-league]');
    if (btn) show(btn.dataset.league);
  });

  document.addEventListener('fav:change', () => show(state.league));
}

main();
