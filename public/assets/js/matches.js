/** Matches: league filter, state tabs, and the demo clock. */

import {
  api,
  esc,
  dayLabel,
  dayKey,
  kickoffTime,
  competitionName,
  competitionShort,
  getFavourite,
  isLive,
  mountReveal,
  emptyState,
  slugify,
} from './common.js';
import { matchRowHtml } from './cards.js';
import { boot } from './page.js';
import { mountCountdowns } from './live.js';

const state = {
  matches: [],
  league: 'all',
  view: 'live',
  favOnly: false,
  mode: 'demo',
};

const listEl = document.getElementById('match-list');
const segEl = document.querySelector('[data-league-filter]');
const countEl = document.querySelector('[data-count]');
const updatedEl = document.querySelector('[data-updated]');
const nextEl = document.querySelector('[data-next-kickoff]');

function leagues() {
  const seen = new Map();
  for (const m of state.matches) {
    const code = m.competition.code;
    if (!code) continue;
    seen.set(code, (seen.get(code) || 0) + 1);
  }
  return [...seen.entries()].sort((a, b) => b[1] - a[1]);
}

function buildFilter() {
  const rows = leagues();
  const total = state.matches.length;
  segEl.innerHTML =
    `<button class="seg" type="button" data-league="all" aria-pressed="${state.league === 'all'}">All<span class="count">${total}</span></button>` +
    rows
      .map(
        ([code, n]) =>
          `<button class="seg" type="button" data-league="${esc(code)}" aria-pressed="${state.league === code}">${esc(
            competitionName(code)
          )}<span class="count">${n}</span></button>`
      )
      .join('');
}

function filtered() {
  const fav = getFavourite();
  return state.matches.filter((m) => {
    if (state.league !== 'all' && m.competition.code !== state.league) return false;
    if (state.favOnly && fav) {
      const a = slugify(m.home.name);
      const b = slugify(m.away.name);
      if (a !== fav.slug && b !== fav.slug) return false;
    }
    if (state.view === 'live') return isLive(m);
    if (state.view === 'recent') return m.status === 'FT';
    if (state.view === 'upcoming') return m.status === 'SCHEDULED';
    return true; // today
  });
}

function sortRows(rows) {
  return rows.slice().sort((a, b) => {
    const liveA = isLive(a) ? 0 : 1;
    const liveB = isLive(b) ? 0 : 1;
    if (liveA !== liveB) return liveA - liveB;
    return new Date(a.kickoff) - new Date(b.kickoff);
  });
}

function render() {
  const rows = sortRows(filtered());
  const fav = getFavourite();

  if (countEl) {
    countEl.textContent = `${rows.length} ${rows.length === 1 ? 'match' : 'matches'}`;
  }

  if (!rows.length) {
    const msg =
      state.view === 'live'
        ? ['Nothing in play', state.favOnly ? 'Your club is not playing right now.' : 'Check Today or Upcoming for the next fixtures.']
        : ['Nothing here', 'Try another league or another tab.'];
    listEl.innerHTML = emptyState(msg[0], msg[1]);
    return;
  }

  // live and recent read best as one flat list; today and upcoming as day groups
  if (state.view === 'live' || state.view === 'recent') {
    listEl.innerHTML = rows.map((m) => matchRowHtml(m, { showCompetition: true })).join('');
    return;
  }

  const groups = new Map();
  for (const m of rows) {
    const key = dayKey(m.kickoff);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  listEl.innerHTML = [...groups.entries()]
    .map(
      ([key, dayRows]) =>
        `<div class="list-day">${esc(dayLabel(dayRows[0].kickoff))} &middot; ${dayRows.length} ${
          dayRows.length === 1 ? 'match' : 'matches'
        }</div>` +
        dayRows
          .map((m) => matchRowHtml(m, { showCompetition: state.league === 'all' }))
          .join('')
    )
    .join('');
}

function nextKickoff() {
  const next = state.matches
    .filter((m) => m.status === 'SCHEDULED' && new Date(m.kickoff) > new Date())
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff))[0];
  if (!next) {
    if (nextEl) nextEl.textContent = '';
    return;
  }
  nextEl.innerHTML = `Next: ${esc(next.home.shortName || next.home.name)} v ${esc(
    next.away.shortName || next.away.name
  )} &middot; ${esc(dayLabel(next.kickoff))} ${esc(kickoffTime(next.kickoff))} &middot; <span data-countdown="${esc(
    next.kickoff
  )}"></span>`;
  mountCountdowns();
}

async function load() {
  const res = await api('/api/matches?view=today').catch(() => ({ matches: [] }));
  state.matches = res.matches || [];
  state.mode = res.source === 'sample' ? 'demo' : 'live';
  if (updatedEl) {
    updatedEl.textContent =
      state.mode === 'live'
        ? `Feed updated ${new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
        : 'Demo data: minutes tick locally, scores are simulated';
  }
  buildFilter();
  nextKickoff();
  render();
}

async function main() {
  await boot();
  await load();

  // nothing in play: open on today's card rather than an empty Live tab
  if (state.view === 'live' && !state.matches.some(isLive)) {
    state.view = 'today';
    document.querySelectorAll('[data-view]').forEach((t) => {
      t.setAttribute('aria-selected', String(t.dataset.view === 'today'));
    });
    render();
  }

  segEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-league]');
    if (!btn) return;
    state.league = btn.dataset.league;
    buildFilter();
    render();
  });

  document.querySelectorAll('[data-view]').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.view = tab.dataset.view;
      document.querySelectorAll('[data-view]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      render();
    });
  });

  const favBtn = document.querySelector('[data-fav-only]');
  if (!getFavourite()) favBtn.hidden = true;
  favBtn.addEventListener('click', () => {
    state.favOnly = !state.favOnly;
    favBtn.setAttribute('aria-pressed', String(state.favOnly));
    render();
  });

  // the rail already owns the demo clock; reuse its ticks for the live tab
  document.addEventListener('rail:tick', (e) => {
    const byId = new Map((e.detail || []).map((m) => [m.id, m]));
    state.matches = state.matches.map((m) => byId.get(m.id) || m);
    if (state.view === 'live') render();
  });

  setInterval(() => {
    if (state.mode === 'live') load();
  }, 45000);
}

main();
