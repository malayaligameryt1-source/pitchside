/** Search across every story: instant, keyboard first, no server. */

import { content, esc, timeAgo, emptyState } from './common.js';
import { articleUrl, categoryLabel } from './cards.js';
import { boot } from './page.js';

const state = { rows: [], q: '', cat: 'all' };

const input = document.getElementById('q');
const hitsEl = document.getElementById('hits');
const countEl = document.querySelector('[data-search-count]');

function haystack(a) {
  return [a.title, a.excerpt, a.author, a.competition, categoryLabel(a.category), (a.tags || []).join(' '), (a.body || []).join(' ')]
    .join(' ')
    .toLowerCase();
}

function mark(text, q) {
  if (!q) return esc(text);
  const i = text.toLowerCase().indexOf(q);
  if (i === -1) return esc(text);
  return `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + q.length))}</mark>${esc(text.slice(i + q.length))}`;
}

function render() {
  const q = state.q.trim().toLowerCase();
  const rows = state.rows.filter((a) => {
    if (state.cat !== 'all' && a.category !== state.cat) return false;
    if (!q) return true;
    return haystack(a).includes(q);
  });

  countEl.textContent = q || state.cat !== 'all' ? `${rows.length} found` : `${state.rows.length} stories`;

  hitsEl.innerHTML = rows.length
    ? rows
        .map(
          (a) => `
      <a class="hit" href="${articleUrl(a)}">
        <span class="hit-title">${mark(a.title, q)}</span>
        <span class="hit-date">${esc(new Date(a.publishedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))}</span>
        <span class="hit-meta">
          ${esc(categoryLabel(a.category))}${a.competition ? ` &middot; ${esc(a.competition)}` : ''} &middot;
          ${esc(timeAgo(a.publishedAt))} &middot; ${a.readMinutes || 3} min read
        </span>
      </a>`
        )
        .join('')
    : emptyState('No stories match', 'Try a shorter word, or clear the filter.');

  try {
    const url = new URL(window.location.href);
    if (q) url.searchParams.set('q', state.q.trim());
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
  } catch {
    /* ignore */
  }
}

async function main() {
  await boot();
  const data = await content('news').catch(() => ({ articles: [] }));
  state.rows = (data.articles || []).slice().sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

  const initial = new URLSearchParams(window.location.search).get('q') || '';
  if (initial) {
    state.q = initial;
    input.value = initial;
  }
  render();
  if (!initial) input.focus();

  input.addEventListener('input', () => {
    state.q = input.value;
    render();
  });

  document.querySelectorAll('[data-cat]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.cat = chip.dataset.cat;
      document.querySelectorAll('[data-cat]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      render();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.activeElement === input) {
      input.value = '';
      state.q = '';
      render();
    }
  });
}

main();
