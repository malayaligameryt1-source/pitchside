/** One match: scoreboard, facts, and where the two clubs sit. */

import { api, esc, crestHtml, competitionName, kickoffLong, isLive, dayLabel, emptyState, slugify } from './common.js';
import { standingsTableHtml } from './cards.js';
import * as feed from './live-feed.js';
import { boot } from './page.js';
import { mountCountdowns } from './live.js';
import { SITE, setPageSeo, breadcrumbs } from './seo.js';

const id = new URLSearchParams(window.location.search).get('id') || '';
const boardEl = document.getElementById('scoreboard');

function scoreboard(m) {
  const live = isLive(m);
  const played = m.status !== 'SCHEDULED';
  const score = played
    ? `<span>${m.home.score ?? 0}</span><span class="dash">&ndash;</span><span>${m.away.score ?? 0}</span>`
    : `<span class="sb-kickoff">${esc(new Date(m.kickoff).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }))}</span>`;
  const status =
    m.status === 'LIVE'
      ? `<span class="live-dot"></span>Live ${m.minute ? `${m.minute}&#39;` : ''}`
      : m.status === 'HT'
      ? '<span class="live-dot"></span>Half time'
      : m.status === 'FT'
      ? 'Full time'
      : 'Kick-off in';

  return `
    <div class="scoreboard${live ? ' is-live' : ''}">
      <h1 class="sb-fixture">${esc(m.home.name)} <span>v</span> ${esc(m.away.name)}</h1>
      <div class="sb-comp">${esc(competitionName(m.competition.code, m.competition.name))}${
    m.matchday ? ` &middot; matchday ${m.matchday}` : ''
  }</div>
      <div class="sb-main">
        <div class="sb-team">${crestHtml(m.home)}<span class="sb-team-name">${esc(m.home.shortName || m.home.name)}</span></div>
        <div class="sb-score">${score}</div>
        <div class="sb-team">${crestHtml(m.away)}<span class="sb-team-name">${esc(m.away.shortName || m.away.name)}</span></div>
      </div>
      <div class="sb-status">${status}${
    m.status === 'SCHEDULED' ? ` <span data-countdown="${esc(m.kickoff)}"></span>` : ''
  }</div>
      <div class="sb-meta">
        <span>${esc(kickoffLong(m.kickoff))}</span>
        ${m.venue ? `<span>${esc(m.venue)}</span>` : ''}
      </div>
    </div>`;
}

async function render() {
  await feed.refreshLive().catch(() => {});
  const res = await api(`/api/match/${encodeURIComponent(id)}`).catch(() => null);
  const m = res && res.match;

  if (!m) {
    boardEl.innerHTML = emptyState('Match not found', 'It may have dropped out of the sample window.');
    return;
  }

  const home = m.home.shortName || m.home.name;
  const away = m.away.shortName || m.away.name;
  document.title = `${home} v ${away} - score, line-ups and table - Pitchside`;

  const canonical = `${SITE}/match.html?id=${encodeURIComponent(m.id)}`;
  const result =
    m.status === 'FT'
      ? `Full time: ${home} ${m.home.score ?? 0}-${m.away.score ?? 0} ${away}.`
      : m.status === 'LIVE' || m.status === 'HT'
      ? `In play: ${home} ${m.home.score ?? 0}-${m.away.score ?? 0} ${away}.`
      : `Kick-off ${kickoffLong(m.kickoff)}.`;
  setPageSeo({
    title: `${home} v ${away} - score, line-ups and table - Pitchside`,
    description: `${result} ${competitionName(m.competition.code, m.competition.name)}${m.venue ? ` at ${m.venue}` : ''}, with both clubs' league positions.`,
    canonical,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'SportsEvent',
          '@id': `${canonical}#match`,
          name: `${m.home.name} v ${m.away.name}`,
          url: canonical,
          startDate: m.kickoff,
          eventStatus:
            m.status === 'POSTPONED' ? 'https://schema.org/EventPostponed' : 'https://schema.org/EventScheduled',
          sport: 'Soccer',
          competitor: [
            { '@type': 'SportsTeam', name: m.home.name },
            { '@type': 'SportsTeam', name: m.away.name },
          ],
          ...(m.venue ? { location: { '@type': 'Place', name: m.venue } } : {}),
        },
        breadcrumbs([
          ['Pitchside', `${SITE}/`],
          ['Scores', `${SITE}/matches.html`],
          [`${home} v ${away}`, canonical],
        ]),
      ],
    },
  });
  boardEl.innerHTML = scoreboard(m);
  mountCountdowns();

  document.getElementById('match-info').innerHTML = `
    <dt>Competition</dt><dd>${esc(competitionName(m.competition.code, m.competition.name))}</dd>
    <dt>Kick-off</dt><dd>${esc(kickoffLong(m.kickoff))}</dd>
    <dt>Venue</dt><dd>${esc(m.venue || 'Not listed')}</dd>
    <dt>Status</dt><dd>${esc(m.status)}${m.minute ? ` &middot; ${m.minute}&#39;` : ''}</dd>
    ${m.matchday ? `<dt>Matchday</dt><dd>${m.matchday}</dd>` : ''}
    ${m.espnUrl ? `<dt>Match centre</dt><dd><a href="${esc(m.espnUrl)}" target="_blank" rel="noopener noreferrer">On ESPN</a></dd>` : ''}
  `;

  // where they sit: the two rows from the league table
  const tableRes = await api(`/api/standings?competition=${encodeURIComponent(m.competition.code)}`).catch(() => null);
  const table = tableRes && tableRes.standings;
  const mount = document.getElementById('match-table');
  if (!table || !table.rows) {
    mount.innerHTML = emptyState('No table for this competition', 'Cup nights do not have one.');
    return;
  }
  const names = [slugify(m.home.name), slugify(m.away.name)];
  const rows = table.rows.filter((r) => names.includes(slugify(r.team.name)));
  mount.innerHTML = rows.length
    ? standingsTableHtml({ ...table, rows }, { favourite: null })
    : standingsTableHtml(table, { favourite: null, showForm: false });
}

async function main() {
  await boot();
  await render();
  setInterval(render, 45000);
}

main();
