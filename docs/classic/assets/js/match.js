import {
  api,
  esc,
  mountNav,
  loadStatus,
  crestHtml,
  statusWord,
  kickoffTime,
  highlightCardHtml,
  emptyState,
} from './common.js';

mountNav();
loadStatus();

const board = document.getElementById('scoreboard');
const infoSection = document.getElementById('match-info');
const infoBody = document.getElementById('match-info-body');
const watchSection = document.getElementById('watch-section');
const watchGrid = document.getElementById('watch-grid');

const matchId = new URLSearchParams(location.search).get('id');

/* ------------------------------------------------------------------ */
/* scoreboard                                                          */
/* ------------------------------------------------------------------ */

function fullDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function scoreboardHtml(m) {
  const live = m.status === 'LIVE' || m.status === 'HT';
  const finished = m.status === 'FT';
  const showScore = (live || finished) && (Number.isInteger(m.home.score) || Number.isInteger(m.away.score));

  const middle = showScore
    ? `<div class="sb-score">${m.home.score ?? 0}<span class="dash">-</span>${m.away.score ?? 0}</div>`
    : `<div class="sb-score sb-kickoff">${esc(kickoffTime(m.kickoff))}</div>`;

  let statusLine;
  if (m.status === 'LIVE') {
    statusLine = `<span class="live-dot"></span>${m.minute ? `${m.minute}'` : 'Live'} &middot; In play`;
  } else if (m.status === 'HT') {
    statusLine = `<span class="live-dot"></span>Half time`;
  } else if (m.status === 'FT') {
    statusLine = 'Full time';
  } else {
    statusLine = `${esc(fullDate(m.kickoff))} &middot; ${esc(kickoffTime(m.kickoff))} your time`;
  }

  const compBits = [];
  if (m.competition && m.competition.name) compBits.push(esc(m.competition.name));
  if (m.matchday) compBits.push(`Matchday ${m.matchday}`);

  return `
    <div class="scoreboard${live ? ' is-live' : ''}">
      <div class="sb-comp">
        ${m.competition && m.competition.emblem ? `<img src="${esc(m.competition.emblem)}" alt="" onerror="this.remove()">` : ''}
        <span>${compBits.join(' &middot; ')}</span>
      </div>
      <div class="sb-main">
        <div class="sb-team">
          ${crestHtml(m.home)}
          <div class="sb-team-name">${esc(m.home.shortName || m.home.name)}</div>
        </div>
        ${middle}
        <div class="sb-team">
          ${crestHtml(m.away)}
          <div class="sb-team-name">${esc(m.away.shortName || m.away.name)}</div>
        </div>
      </div>
      <div class="sb-status">${statusLine}</div>
      <div class="sb-meta">
        ${m.venue ? `<span>${esc(m.venue)}</span>` : ''}
        <span>${esc(fullDate(m.kickoff))}</span>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* match information                                                   */
/* ------------------------------------------------------------------ */

function infoHtml(m) {
  const rows = [
    ['Competition', m.competition && m.competition.name],
    ['Matchday', m.matchday],
    ['Kick-off', `${fullDate(m.kickoff)}, ${kickoffTime(m.kickoff)}`],
    ['Venue', m.venue],
    ['Status', statusWord(m.status)],
    ['Source', m.provider === 'sample' ? 'Sample data' : 'Football data API'],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '');

  return `<dl class="info-grid">
    ${rows
      .map(
        ([label, value]) =>
          `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`
      )
      .join('')}
  </dl>
  <p class="panel-note" style="margin-top:14px;margin-bottom:0">
    Line-ups, goal times and cards are not on the free data tier. The paid plan at
    football-data.org adds them; the code only needs a new function in lib/providers.js.
  </p>`;
}

/* ------------------------------------------------------------------ */
/* highlights for this competition                                     */
/* ------------------------------------------------------------------ */

async function renderWatch(m) {
  const data = await api('/data/highlights.json').catch(() => ({ highlights: [] }));
  const code = m.competition && m.competition.code;
  const rows = (data.highlights || []).filter((h) => !code || h.competition === code).slice(0, 3);
  const fallback = rows.length ? rows : (data.highlights || []).slice(0, 3);
  if (fallback.length === 0) return;
  watchSection.hidden = false;
  watchGrid.innerHTML = fallback.map(highlightCardHtml).join('');
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

async function boot() {
  if (!matchId) {
    board.innerHTML = emptyState('No match selected', 'Open a match from the matches page.');
    return;
  }

  const data = await api(`/api/match/${encodeURIComponent(matchId)}`).catch(() => ({ match: null }));
  const m = data.match;

  if (!m) {
    board.innerHTML = emptyState(
      'Match not found',
      'This match is not in the current data. Pick another from the matches page.'
    );
    return;
  }

  document.title = `${m.home.shortName || m.home.name} v ${m.away.shortName || m.away.name} - Pitchside`;
  board.innerHTML = scoreboardHtml(m);
  infoSection.hidden = false;
  infoBody.innerHTML = infoHtml(m);
  renderWatch(m);
}

boot();
