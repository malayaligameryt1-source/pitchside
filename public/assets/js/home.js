/** The front page. */

import {
  api,
  content,
  esc,
  timeAgo,
  dayLabel,
  kickoffTime,
  competitionName,
  getFavourite,
  isLive,
  mountReveal,
  mountCounts,
  emptyState,
  untilParts,
} from './common.js';
import {
  articleCardHtml,
  sideStoryHtml,
  stripCardHtml,
  transferRowHtml,
  highlightCardHtml,
  standingsTableHtml,
  bandKeyHtml,
  formGuideHtml,
  formFromMatches,
  fillBars,
  formPips,
  articleUrl,
  categoryLabel,
} from './cards.js';
import { boot } from './page.js';
import { mountCountdowns } from './live.js';
import { PHOTOS, photoImg, photoCreditHtml } from './photos.js';

const lead = document.getElementById('lead');
const side = document.getElementById('side');

async function loadAll() {
  const [news, transfers, highlights] = await Promise.all([
    content('news'),
    content('transfers'),
    content('highlights'),
  ]);
  return { news: news.articles || [], transfers: transfers.transfers || [], highlights: highlights.highlights || [] };
}

function heroHtml(a) {
  const key = a.image && PHOTOS[a.image] ? a.image : 'silhouette';
  return `
    <div class="hero">
      <div class="hero-inner">
        <div class="hero-rule">${esc(categoryLabel(a.category))}${a.competition ? ` &middot; ${esc(a.competition)}` : ''}</div>
        <h1><a href="${articleUrl(a)}">${esc(a.title)}</a></h1>
        <p>${esc(a.excerpt)}</p>
        <div class="hero-meta">
          <span>${esc(a.author || 'Pitchside')}</span>
          <span class="sep">&middot;</span>
          <span>${esc(timeAgo(a.publishedAt))}</span>
          ${a.readMinutes ? `<span class="sep">&middot;</span><span>${a.readMinutes} min read</span>` : ''}
          ${a.sample ? '<span class="badge badge-grey">Demo</span>' : ''}
        </div>
      </div>
      <div class="hero-bg">
        <div class="cover ${esc(a.cover || 'cover-1')}"></div>
        ${photoImg(key, { cls: 'photo hero-photo', wide: true, eager: true, sizes: '(min-width: 1000px) 700px, 96vw' })}
        <span class="hero-credit">Picture: ${photoCreditHtml(key)}</span>
      </div>
    </div>`;
}

/* Five pictures, scrolled sideways on a phone. Atmosphere only, captioned as
   such, with the photographer named. */
const PICTURE_STRIP = ['stadium-night', 'street', 'fans', 'kids', 'action'];

function pictureStrip() {
  const mount = document.getElementById('photo-strip');
  if (!mount) return;
  mount.innerHTML = PICTURE_STRIP.map((key, i) => {
    const p = PHOTOS[key];
    return `
      <figure class="photo-card" style="--i:${i}">
        <div class="photo-frame">${photoImg(key, { sizes: '(min-width: 1000px) 300px, 70vw' })}</div>
        <figcaption>
          <span class="photo-cap">${esc(p.caption)}</span>
          <span class="photo-credit">${photoCreditHtml(key)}</span>
        </figcaption>
      </figure>`;
  }).join('');
}

function statsBand(matches) {
  const live = matches.filter(isLive);
  const todayKey = new Date().toDateString();
  const scored = matches.filter(
    (m) => (m.status === 'FT' || isLive(m)) && new Date(m.kickoff).toDateString() === todayKey
  );
  const goals = scored.reduce((sum, m) => sum + (m.home.score || 0) + (m.away.score || 0), 0);
  const next = matches
    .filter((m) => m.status === 'SCHEDULED' && new Date(m.kickoff) > new Date())
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff))[0];
  const leagues = new Set(matches.map((m) => m.competition.code)).size;

  const set = (key, html) => {
    const el = document.querySelector(`[data-stat="${key}"]`);
    if (el) el.innerHTML = html;
  };
  set('live', `<span data-countup="${live.length}">${live.length}</span>${live.length ? ' <small>now</small>' : ''}`);
  const liveStat = document.querySelector('[data-stat="live"]');
  if (liveStat) liveStat.closest('.stat').classList.toggle('is-live', live.length > 0);
  set('goals', `<span data-countup="${goals}">${goals}</span>`);
  set('leagues', `<span data-countup="${leagues}">${leagues}</span>`);
  mountCounts();
  if (next) {
    set('next', `<span data-countdown="${esc(next.kickoff)}" style="font-size:16px"></span>`);
    mountCountdowns();
  } else {
    set('next', '<span style="font-size:16px">none soon</span>');
  }
}

function favModule(team, table, matches) {
  const row = table && table.rows.find((r) => r.position === team.position);
  const nextMatch = matches
    .filter(
      (m) =>
        m.status === 'SCHEDULED' &&
        (m.home.name === team.name || m.away.name === team.name)
    )
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff))[0];

  return `
    <div class="split">
      <div>
        <div class="row-between">
          <h3 style="font-size:26px;letter-spacing:-0.02em">
            <a href="team.html?t=${encodeURIComponent(team.slug)}">${esc(team.name)}</a>
          </h3>
          <span class="badge badge-soft">${esc(team.league)} &middot; ${team.position}${ordinal(team.position)}</span>
        </div>
        <div class="card-meta" style="margin-top:8px">
          <span>${team.points} pts from ${team.played}</span>
          <span class="sep">&middot;</span>
          <span>${team.goalsFor} scored, ${team.goalsAgainst} conceded</span>
        </div>
        <div style="margin-top:10px">${formPips(row ? row.form : team.form)}</div>
      </div>
      <div class="split-side">
        <div class="note-inline" style="margin-bottom:6px">Next fixture</div>
        ${
          nextMatch
            ? `<div class="match-row" style="border-bottom:0;padding:0">
                 <div class="match-time">${esc(dayLabel(nextMatch.kickoff))}<span class="match-comp">${esc(kickoffTime(nextMatch.kickoff))}</span></div>
                 <div class="match-teams">
                   <div class="match-team"><span>${esc(nextMatch.home.shortName || nextMatch.home.name)}</span></div>
                   <div class="match-team"><span>${esc(nextMatch.away.shortName || nextMatch.away.name)}</span></div>
                 </div>
                 <div class="match-scores"><span class="dim">&ndash;</span><span class="dim">&ndash;</span></div>
               </div>
               <div style="margin-top:10px">${'<span data-countdown="' + esc(nextMatch.kickoff) + '"></span>'}</div>`
            : '<p class="muted">No fixture in the sample window.</p>'
        }
      </div>
    </div>`;
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

async function mountFavourite(matches) {
  const fav = getFavourite();
  const section = document.getElementById('fav-section');
  if (!fav || !section) return;

  let team = null;
  if (window.PITCHSIDE_DATA && window.PITCHSIDE_DATA.teams) {
    team = window.PITCHSIDE_DATA.teams[fav.slug] || null;
  }
  if (!team) {
    // live-API mode: read the position from the league table
    try {
      const res = await api(`/api/standings?competition=${encodeURIComponent(fav.league || 'PL')}`);
      const table = res.standings;
      const row = table && table.rows.find((r) => r.team.name === fav.name);
      if (row) {
        team = {
          slug: fav.slug,
          name: fav.name,
          league: fav.league,
          position: row.position,
          points: row.points,
          played: row.played,
          goalsFor: row.goalsFor,
          goalsAgainst: row.goalsAgainst,
          form: row.form,
        };
      }
    } catch {
      /* fall through to the link-only state */
    }
  }
  if (!team) return;

  let table = null;
  try {
    const res = await api(`/api/standings?competition=${encodeURIComponent(team.league || 'PL')}`);
    table = res.standings;
  } catch {
    table = null;
  }

  section.hidden = false;
  section.querySelector('#fav-module').innerHTML = favModule(team, table, matches);
  mountCountdowns();
}

async function main() {
  // The header, the rail and the scoreboard all come off the network. The
  // stories are what a reader came for, so the lead is painted the moment they
  // land and the scores fill in underneath a moment later.
  const booted = boot();
  const matchesPromise = api('/api/matches?view=today').catch(() => ({ matches: [] }));

  const all = await loadAll();
  const { news, transfers, highlights } = all;

  /* lead story + second read */
  const featured = news.find((a) => a.featured) || news[0];
  const rest = news.filter((a) => a.id !== featured.id);
  if (featured) lead.innerHTML = heroHtml(featured);
  side.innerHTML = rest.slice(0, 3).map(sideStoryHtml).join('');

  /* latest */
  const grid = document.getElementById('latest-grid');
  grid.innerHTML = rest
    .slice(3, 9)
    .map((a, i) => articleCardHtml(a, { reveal: true, index: i + 1 }))
    .join('');

  /* in pictures */
  pictureStrip();

  await booted;
  const matches = (await matchesPromise).matches || [];
  statsBand(matches);

  /* in play */
  const live = matches.filter(isLive);
  const liveSection = document.getElementById('live-section');
  const strip = document.getElementById('live-strip');
  if (live.length && strip) {
    liveSection.hidden = false;
    strip.innerHTML = live.map(stripCardHtml).join('');
  }

  /* the table, and the form guide beside it */
  try {
    const tableRes = await api('/api/standings?competition=PL');
    const table = tableRes.standings;
    if (table) {
      document.getElementById('table-snap').innerHTML = standingsTableHtml(table, { favourite: (getFavourite() || {}).slug || null });
      document.getElementById('table-bands').innerHTML = bandKeyHtml(table.competition.code);
    }
    const guideEl = document.getElementById('scorers-snap');
    if (guideEl) {
      const recent = await api('/api/matches?view=all').catch(() => ({ matches: [] }));
      const guide = formFromMatches([...(recent.matches || []), ...matches], 'PL');
      guideEl.innerHTML = guide.length
        ? formGuideHtml(guide, { limit: 6 })
        : emptyState('No results yet this month', 'The form guide fills in as matches finish.');
      fillBars();
    }
  } catch {
    document.getElementById('table-snap').innerHTML = emptyState('No table yet');
  }

  /* transfers */
  document.getElementById('transfer-preview').innerHTML = transfers.slice(0, 5).map(sideStoryHtml).join('');

  /* highlights */
  document.getElementById('highlights-grid').innerHTML = highlights
    .slice(0, 3)
    .map((h, i) => highlightCardHtml(h, { reveal: true, index: i }))
    .join('');

  await mountFavourite(matches);
  mountReveal();
  document.addEventListener('fav:change', () => window.location.reload());
}

main();
