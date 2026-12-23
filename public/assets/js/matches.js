import {
  api,
  esc,
  mountNav,
  loadStatus,
  matchRowHtml,
  dayKey,
  dayLabel,
  kickoffTime,
  skeletonList,
  emptyState,
} from './common.js';

mountNav();

const output = document.getElementById('match-output');
const tabs = [...document.querySelectorAll('.tabs [data-view]')];
const chipsHost = document.getElementById('comp-chips');
const updatedLine = document.getElementById('updated-line');

const state = {
  view: new URLSearchParams(location.search).get('view') || 'live',
  competition: 'ALL',
  matches: [],
  status: null,
};

/* ------------------------------------------------------------------ */
/* grouping                                                            */
/* ------------------------------------------------------------------ */

function groupByDay(matches) {
  const groups = new Map();
  for (const m of matches) {
    const key = dayKey(m.kickoff);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  return groups;
}

function renderList(matches) {
  if (matches.length === 0) {
    const copy = {
      live: ['No matches in play right now', 'Try Today or Upcoming.'],
      today: ['Nothing on today', 'Check Upcoming for the next fixtures.'],
      upcoming: ['No upcoming fixtures', 'The free data tier covers a limited set of competitions.'],
      recent: ['No recent results', 'Results appear once matches finish.'],
    }[state.view];
    return emptyState(copy[0], copy[1]);
  }

  // Show the league code on each row only when the list mixes competitions.
  const comps = new Set(matches.map((m) => m.competition && m.competition.code).filter(Boolean));
  const showComp = comps.size > 1;

  // Live matches are shown as one flat list - a day heading is noise when
  // the game is happening right now.
  if (state.view === 'live') {
    return `<div class="match-list">${matches.map((m) => matchRowHtml(m, showComp)).join('')}</div>`;
  }

  const groups = groupByDay(matches);
  return `<div class="match-list">${[...groups.entries()]
    .map(
      ([, rows]) =>
        `<div class="list-day">${esc(dayLabel(rows[0].kickoff))}</div>` +
        rows.map((m) => matchRowHtml(m, showComp)).join('')
    )
    .join('')}</div>`;
}

/* ------------------------------------------------------------------ */
/* competition chips                                                   */
/* ------------------------------------------------------------------ */

function renderChips(matches) {
  const seen = new Map();
  for (const m of matches) {
    if (m.competition && m.competition.code && !seen.has(m.competition.code)) {
      seen.set(m.competition.code, m.competition.name || m.competition.code);
    }
  }

  if (seen.size < 2) {
    chipsHost.innerHTML = '';
    return;
  }

  const all = [['ALL', 'All competitions'], ...seen.entries()];
  chipsHost.innerHTML = all
    .map(
      ([code, name]) =>
        `<button class="chip" data-comp="${esc(code)}" aria-pressed="${state.competition === code}">${esc(name)}</button>`
    )
    .join('');

  chipsHost.querySelectorAll('[data-comp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.competition = btn.dataset.comp;
      renderChips(state.matches);
      render();
    });
  });
}

/* ------------------------------------------------------------------ */
/* filtering                                                           */
/* ------------------------------------------------------------------ */

function visibleMatches() {
  const now = new Date();
  let rows = state.matches;

  if (state.view === 'today') {
    const today = dayKey(now);
    rows = rows.filter((m) => dayKey(m.kickoff) === today);
  } else if (state.view === 'upcoming') {
    rows = rows.filter(
      (m) => new Date(m.kickoff) >= now && (m.status === 'SCHEDULED' || m.status === 'LIVE')
    );
  } else if (state.view === 'recent') {
    rows = rows.filter((m) => m.status === 'FT');
  }

  if (state.competition !== 'ALL') {
    rows = rows.filter((m) => m.competition && m.competition.code === state.competition);
  }

  return rows.sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
}

function render() {
  output.innerHTML = renderList(visibleMatches());
}

/* ------------------------------------------------------------------ */
/* loading                                                             */
/* ------------------------------------------------------------------ */

async function load() {
  output.innerHTML = skeletonList(4);
  // 'today' gives us a week of fixtures, which covers three of the four tabs.
  const query = state.view === 'live' || state.view === 'recent' ? state.view : 'today';
  const data = await api(`/api/matches?view=${query}`).catch(() => ({
    matches: [],
    source: 'error',
  }));

  state.matches = data.matches || [];
  renderChips(state.matches);
  render();

  // Honest note about how fresh the scores are.
  const parts = [];
  if (data.updatedAt) {
    parts.push(`Updated ${kickoffTime(data.updatedAt)}`);
  }
  if (state.status && state.status.liveIsDelayed && state.status.mode === 'api') {
    parts.push('Free data tier: scores can lag a few minutes behind the live game');
  }
  updatedLine.textContent = parts.join(' \u00b7 ') || 'Scores, fixtures and results';
}

/* ------------------------------------------------------------------ */
/* tabs                                                                */
/* ------------------------------------------------------------------ */

function selectView(view) {
  state.view = view;
  state.competition = 'ALL';
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === view)));
  const url = new URL(location.href);
  url.searchParams.set('view', view);
  history.replaceState({}, '', url);
  load();
}

tabs.forEach((tab) => tab.addEventListener('click', () => selectView(tab.dataset.view)));

async function boot() {
  state.status = await loadStatus();
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === state.view)));
  await load();
}

boot();
