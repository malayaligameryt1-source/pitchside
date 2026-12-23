import {
  api,
  esc,
  mountNav,
  loadStatus,
  highlightCardHtml,
  emptyState,
} from './common.js';

mountNav();
loadStatus();

const grid = document.getElementById('highlights-grid');
const chipsHost = document.getElementById('comp-chips');

let all = [];
let active = 'ALL';

const COMP_NAMES = {
  PL: 'Premier League',
  CL: 'Champions League',
  PD: 'La Liga',
  BL1: 'Bundesliga',
  SA: 'Serie A',
  FL1: 'Ligue 1',
};

function renderChips() {
  const codes = [...new Set(all.map((h) => h.competition).filter(Boolean))];
  if (codes.length < 2) {
    chipsHost.innerHTML = '';
    return;
  }
  const options = [['ALL', 'All'], ...codes.map((c) => [c, COMP_NAMES[c] || c])];
  chipsHost.innerHTML = options
    .map(
      ([key, label]) =>
        `<button class="chip" data-comp="${esc(key)}" aria-pressed="${active === key}">${esc(label)}</button>`
    )
    .join('');

  chipsHost.querySelectorAll('[data-comp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active = btn.dataset.comp;
      renderChips();
      render();
    });
  });
}

function render() {
  const rows = active === 'ALL' ? all : all.filter((h) => h.competition === active);
  if (rows.length === 0) {
    grid.innerHTML = emptyState('No highlights yet', 'Add rows to data/highlights.json.');
    return;
  }
  grid.innerHTML = rows.map(highlightCardHtml).join('');
}

async function boot() {
  const data = await api('/data/highlights.json').catch(() => ({ highlights: [] }));
  all = (data.highlights || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  renderChips();
  render();
}

boot();
