/** Transfers: league filter and state filter, instant. */

import { content, esc, competitionName, emptyState, mountReveal } from './common.js';
import { transferRowHtml } from './cards.js';
import { boot } from './page.js';

const state = { rows: [], league: 'all', status: 'all' };

const listEl = document.getElementById('transfer-list');
const segEl = document.querySelector('[data-league-filter]');
const countEl = document.querySelector('[data-count]');

function leagues() {
  const seen = new Map();
  for (const t of state.rows) {
    if (!t.league) continue;
    seen.set(t.league, (seen.get(t.league) || 0) + 1);
  }
  return [...seen.entries()].sort((a, b) => b[1] - a[1]);
}

function buildFilter() {
  segEl.innerHTML =
    `<button class="seg" type="button" data-league="all" aria-pressed="${state.league === 'all'}">All leagues<span class="count">${state.rows.length}</span></button>` +
    leagues()
      .map(
        ([code, n]) =>
          `<button class="seg" type="button" data-league="${esc(code)}" aria-pressed="${state.league === code}">${esc(
            competitionName(code)
          )}<span class="count">${n}</span></button>`
      )
      .join('');
}

function render() {
  const rows = state.rows.filter(
    (t) =>
      (state.league === 'all' || t.league === state.league) &&
      (state.status === 'all' || t.status === state.status)
  );
  countEl.textContent = `${rows.length} ${rows.length === 1 ? 'line' : 'lines'}`;
  listEl.innerHTML = rows.length
    ? rows.map(transferRowHtml).join('')
    : emptyState('Nothing matches', 'Try another league or set the state back to Everything.');
}

async function main() {
  await boot();
  const data = await content('transfers').catch(() => ({ transfers: [] }));
  state.rows = (data.transfers || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  buildFilter();
  render();
  mountReveal();

  segEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-league]');
    if (!btn) return;
    state.league = btn.dataset.league;
    buildFilter();
    render();
  });

  document.querySelectorAll('[data-status]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.status = chip.dataset.status;
      document.querySelectorAll('[data-status]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      render();
    });
  });
}

main();
