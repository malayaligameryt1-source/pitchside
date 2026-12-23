/** Highlights, filtered by competition. */

import { content, esc, competitionName, emptyState, mountReveal } from './common.js';
import { highlightCardHtml } from './cards.js';
import { boot } from './page.js';

const state = { rows: [], comp: 'all' };
const gridEl = document.getElementById('highlight-grid');
const segEl = document.querySelector('[data-comp-filter]');
const countEl = document.querySelector('[data-count]');

function comps() {
  const seen = new Map();
  for (const h of state.rows) seen.set(h.competition, (seen.get(h.competition) || 0) + 1);
  return [...seen.entries()];
}

function buildFilter() {
  segEl.innerHTML =
    `<button class="seg" type="button" data-comp="all" aria-pressed="${state.comp === 'all'}">All<span class="count">${state.rows.length}</span></button>` +
    comps()
      .map(
        ([code, n]) =>
          `<button class="seg" type="button" data-comp="${esc(code)}" aria-pressed="${state.comp === code}">${esc(
            competitionName(code)
          )}<span class="count">${n}</span></button>`
      )
      .join('');
}

function render() {
  const rows = state.rows.filter((h) => state.comp === 'all' || h.competition === state.comp);
  countEl.textContent = `${rows.length} ${rows.length === 1 ? 'clip' : 'clips'}`;
  gridEl.innerHTML = rows.length
    ? rows.map((h) => highlightCardHtml(h, { reveal: true })).join('')
    : emptyState('Nothing here yet', 'No clips for that competition in the demo.');
  mountReveal();
}

async function main() {
  await boot();
  const data = await content('highlights').catch(() => ({ highlights: [] }));
  state.rows = data.highlights || [];
  buildFilter();
  render();

  segEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-comp]');
    if (!btn) return;
    state.comp = btn.dataset.comp;
    buildFilter();
    render();
  });
}

main();
