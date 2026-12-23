import {
  api,
  esc,
  mountNav,
  loadStatus,
  articleCardHtml,
  emptyState,
} from './common.js';

mountNav();
loadStatus();

const output = document.getElementById('transfer-output');
const chipsHost = document.getElementById('status-chips');
const storiesSection = document.getElementById('transfer-stories');
const storiesGrid = document.getElementById('transfer-stories-grid');

const FILTERS = [
  ['ALL', 'All'],
  ['done', 'Done deals'],
  ['advanced', 'Advanced'],
  ['rumour', 'Rumours'],
  ['failed', 'Off'],
];

let all = [];
let active = 'ALL';

const BADGE = {
  done: ['badge-green', 'Done'],
  advanced: ['badge-amber', 'Advanced'],
  rumour: ['badge-grey', 'Rumour'],
  failed: ['badge-red', 'Off'],
};

function dateLabel(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
}

function rowHtml(t) {
  const [cls, label] = BADGE[t.status] || BADGE.rumour;
  return `
    <div class="transfer" data-status="${esc(t.status)}">
      <div class="transfer-player">
        ${esc(t.player)}
        ${t.position ? `<span class="transfer-pos">${esc(t.position)}</span>` : ''}
        <span class="badge ${cls}">${label}</span>
      </div>
      <div class="transfer-fee">${esc(t.fee || '')}</div>
      <div class="transfer-move">
        <span>${esc(t.from)}</span>
        <span class="arrow">&rarr;</span>
        <span class="to">${esc(t.to)}</span>
        <span class="dim">&middot; ${esc(t.type || 'permanent')}</span>
        <span class="dim">&middot; ${esc(dateLabel(t.date))}</span>
      </div>
      ${t.note ? `<div class="transfer-note">${esc(t.note)}</div>` : ''}
    </div>`;
}

function renderChips() {
  const counts = {};
  for (const t of all) counts[t.status] = (counts[t.status] || 0) + 1;

  chipsHost.innerHTML = FILTERS.filter(
    ([key]) => key === 'ALL' || counts[key]
  )
    .map(([key, label]) => {
      const n = key === 'ALL' ? all.length : counts[key];
      return `<button class="chip" data-status="${key}" aria-pressed="${active === key}">${label} (${n})</button>`;
    })
    .join('');

  chipsHost.querySelectorAll('[data-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active = btn.dataset.status;
      renderChips();
      render();
    });
  });
}

function render() {
  const rows = active === 'ALL' ? all : all.filter((t) => t.status === active);
  if (rows.length === 0) {
    output.innerHTML = emptyState('Nothing here', 'Add rows to data/transfers.json.');
    return;
  }
  output.innerHTML = `<div class="transfer-list">${rows.map(rowHtml).join('')}</div>`;
}

async function boot() {
  const [transfers, news] = await Promise.all([
    api('/data/transfers.json').catch(() => ({ transfers: [] })),
    api('/data/news.json').catch(() => ({ articles: [] })),
  ]);

  all = (transfers.transfers || []).slice().sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  renderChips();
  render();

  const stories = (news.articles || []).filter((a) => a.category === 'transfer').slice(0, 2);
  if (stories.length) {
    storiesSection.hidden = false;
    storiesGrid.innerHTML = stories.map(articleCardHtml).join('');
  }
}

boot();
