/**
 * Every piece of markup that appears on more than one page.
 * Keeping them here means a card looks the same everywhere.
 */

import {
  esc,
  crestHtml,
  initials,
  dayLabel,
  kickoffTime,
  timeAgo,
  isLive,
  competitionShort,
  competitionName,
  teamUrl,
  slugify,
} from './common.js';
import { photoImg, photoForArticle, photoForHighlight } from './photos.js';

const CATEGORY_LABELS = {
  news: 'News',
  transfer: 'Transfers',
  analysis: 'Analysis',
  preview: 'Preview',
  report: 'Report',
};

/** "5 min read" for our own stories, "On ESPN" for a headline we link out to. */
export function readMeta(a) {
  if (a.readMinutes) return `<span class="sep">&middot;</span><span>${a.readMinutes} min read</span>`;
  return `<span class="sep">&middot;</span><span>${esc(a.source || 'Pitchside')}</span>`;
}

export function categoryLabel(cat) {
  return CATEGORY_LABELS[cat] || cat || 'News';
}

export function articleUrl(a) {
  return `article.html?id=${encodeURIComponent(a.id)}`;
}

/* ---------------------------------------------------------------- */
/* stories                                                           */
/* ---------------------------------------------------------------- */

export function articleCardHtml(a, { reveal = false, index = 0, eager = false } = {}) {
  return `
    <a class="card${reveal ? ' reveal' : ''}" href="${articleUrl(a)}">
      <div class="card-media">
        <div class="cover ${esc(a.cover || 'cover-1')}"></div>
        ${photoImg(photoForArticle(a, index), { eager })}
        <span class="badge badge-cat">${esc(categoryLabel(a.category))}</span>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(a.title)}</h3>
        <p class="card-excerpt">${esc(a.excerpt)}</p>
        <div class="card-meta">
          ${a.competition ? `<span class="badge badge-soft">${esc(a.competition)}</span>` : ''}
          ${a.sample ? '<span class="badge badge-grey">Demo</span>' : ''}
          <span>${esc(timeAgo(a.publishedAt))}</span>
          ${readMeta(a)}
        </div>
      </div>
    </a>`;
}

export function rowCardHtml(a, { reveal = false, index = 0 } = {}) {
  return `
    <a class="card row-card${reveal ? ' reveal' : ''}" href="${articleUrl(a)}">
      <div class="thumb">
        <div class="cover ${esc(a.cover || 'cover-1')}"></div>
        ${photoImg(photoForArticle(a, index), { square: true })}
      </div>
      <div>
        <h3 class="card-title">${esc(a.title)}</h3>
        <div class="card-meta">
          <span class="badge badge-soft">${esc(categoryLabel(a.category))}</span>
          <span>${esc(timeAgo(a.publishedAt))}</span>
        </div>
      </div>
    </a>`;
}

export function sideStoryHtml(a) {
  return `
    <a class="side-story" href="${articleUrl(a)}">
      <span class="side-kicker">${esc(categoryLabel(a.category))}${a.competition ? ` &middot; ${esc(a.competition)}` : ''}</span>
      <h3>${esc(a.title)}</h3>
      <p>${esc(a.excerpt)}</p>
      <span class="side-meta">${esc(timeAgo(a.publishedAt))}${a.readMinutes ? ` &middot; ${a.readMinutes} min read` : ` &middot; ${esc(a.source || 'Pitchside')}`}</span>
    </a>`;
}

/* ---------------------------------------------------------------- */
/* matches                                                           */
/* ---------------------------------------------------------------- */

function timeLabel(m) {
  if (m.status === 'LIVE') return { text: m.minute ? `${m.minute}'` : 'LIVE', cls: 'is-live' };
  if (m.status === 'HT') return { text: 'HT', cls: 'is-live' };
  if (m.status === 'FT') return { text: 'FT', cls: 'is-ft' };
  if (m.status === 'POSTPONED') return { text: 'PP', cls: 'is-ft' };
  return { text: kickoffTime(m.kickoff), cls: '' };
}

function hasScore(m) {
  return Number.isInteger(m.home.score) || Number.isInteger(m.away.score);
}

function isLoser(side, m) {
  if (!hasScore(m) || m.status === 'SCHEDULED') return false;
  const a = m.home.score ?? 0;
  const b = m.away.score ?? 0;
  return side === 'home' ? a < b : b < a;
}

export function matchRowHtml(m, { showCompetition = false } = {}) {
  const t = timeLabel(m);
  const showScore = hasScore(m) && m.status !== 'SCHEDULED';
  const scoreCell = showScore
    ? `<div class="match-scores">
         <span class="${isLoser('home', m) ? 'is-loser' : ''}">${m.home.score ?? 0}</span>
         <span class="${isLoser('away', m) ? 'is-loser' : ''}">${m.away.score ?? 0}</span>
       </div>`
    : `<div class="match-scores"><span class="dim">&ndash;</span><span class="dim">&ndash;</span></div>`;

  return `
    <a class="match-row${isLive(m) ? ' is-live' : ''}" href="match.html?id=${encodeURIComponent(m.id)}">
      <div class="match-time ${t.cls}">${m.status === 'LIVE' ? '<span class="live-dot"></span>' : ''}${esc(t.text)}${
        showCompetition ? `<span class="match-comp">${esc(competitionShort(m.competition.code))}</span>` : ''
      }</div>
      <div class="match-teams">
        <div class="match-team ${isLoser('home', m) ? 'is-loser' : ''}">${crestHtml(m.home)}<span>${esc(m.home.shortName || m.home.name)}</span></div>
        <div class="match-team ${isLoser('away', m) ? 'is-loser' : ''}">${crestHtml(m.away)}<span>${esc(m.away.shortName || m.away.name)}</span></div>
      </div>
      ${scoreCell}
    </a>`;
}

/** One fixture per line on the rail under the masthead. */
export function railItemHtml(m, { flash = false } = {}) {
  const live = isLive(m);
  const score = hasScore(m) && m.status !== 'SCHEDULED' ? `${m.home.score ?? 0}-${m.away.score ?? 0}` : 'v';
  const min = live ? (m.status === 'HT' ? 'HT' : `${m.minute || 0}'`) : m.status === 'FT' ? 'FT' : kickoffTime(m.kickoff);
  return `
    <a class="rail-item${live ? ' is-live' : ''}${flash ? ' is-goal' : ''}" href="match.html?id=${encodeURIComponent(m.id)}">
      <span class="min">${esc(min)}</span>
      <span class="team">${esc(m.home.shortName || m.home.name)}</span>
      <span class="score">${esc(score)}</span>
      <span class="team">${esc(m.away.shortName || m.away.name)}</span>
    </a>`;
}

export function stripCardHtml(m) {
  const t = timeLabel(m);
  const live = isLive(m);
  const showScore = hasScore(m) && m.status !== 'SCHEDULED';
  const line = (side, team) => {
    const loser = isLoser(side, m) ? 'is-loser' : '';
    const score = showScore ? `<b class="${loser}">${team.score ?? 0}</b>` : '';
    return `<div class="strip-team ${loser}">${crestHtml(team)}<span class="strip-name">${esc(team.shortName || team.name)}</span>${score}</div>`;
  };
  return `
    <a class="strip-card ${live ? 'is-live' : ''}" href="match.html?id=${encodeURIComponent(m.id)}">
      <div class="strip-top">
        <span>${esc(competitionName(m.competition.code, m.competition.name))}</span>
        <span class="${live ? 'strip-live' : ''}">${esc(t.text)}</span>
      </div>
      ${line('home', m.home)}
      ${line('away', m.away)}
    </a>`;
}

/* ---------------------------------------------------------------- */
/* highlights                                                        */
/* ---------------------------------------------------------------- */

export function highlightCardHtml(h, { reveal = false, index = 0 } = {}) {
  const hasVideo = Boolean(h.videoId);
  const href = hasVideo
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(h.videoId)}`
    : h.channelUrl;
  const thumb = hasVideo
    ? `<img src="https://i.ytimg.com/vi/${encodeURIComponent(h.videoId)}/hqdefault.jpg" alt="" loading="lazy" class="photo" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
    : `<div class="cover ${esc(h.cover || 'hl-1')}"></div>${photoImg(photoForHighlight(h, index), { sizes: '(min-width: 1000px) 360px, (min-width: 640px) 46vw, 92vw' })}`;

  return `
    <a class="card hl-card${reveal ? ' reveal' : ''}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">
      <div class="hl-media">
        ${thumb}
        <div class="hl-play"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></span></div>
        <div class="hl-channel">${esc(h.channel)}</div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(h.title)}</h3>
        <div class="card-meta">
          <span class="badge badge-soft">${esc(competitionShort(h.competition))}</span>
          <span>${hasVideo ? 'Watch on YouTube' : h.channel && /espn/i.test(h.channel) ? 'Watch on ESPN' : 'Official channel'}</span>
        </div>
      </div>
    </a>`;
}

/* ---------------------------------------------------------------- */
/* transfers                                                         */
/* ---------------------------------------------------------------- */

const STATUS_BADGE = {
  done: ['badge-green', 'Done'],
  advanced: ['badge-amber', 'Advanced'],
  rumour: ['badge-grey', 'Rumour'],
  failed: ['badge-red', 'Off'],
};

export function transferRowHtml(t) {
  const [cls, label] = STATUS_BADGE[t.status] || ['badge-grey', t.status];
  return `
    <article class="transfer" data-status="${esc(t.status)}" data-league="${esc(t.league || '')}">
      <div class="transfer-player">
        ${esc(t.player)}
        <span class="transfer-pos">${esc(t.position)}</span>
        <span class="badge ${cls}">${esc(label)}</span>
      </div>
      <div class="transfer-fee">${esc(t.fee)}</div>
      <div class="transfer-move">
        <span>${esc(t.from)}</span>
        <span class="arrow" aria-hidden="true">&rarr;</span>
        <span class="to">${esc(t.to)}</span>
        <span class="badge badge-soft">${esc(competitionShort(t.league))}</span>
      </div>
      <p class="transfer-note">${esc(t.note)} <span class="dim">&middot; ${esc(t.source)} &middot; ${esc(t.date)}</span></p>
    </article>`;
}

/* ---------------------------------------------------------------- */
/* league table                                                      */
/* ---------------------------------------------------------------- */

/** Which places mean what, per competition. Printed as coloured bands. */
export function bandsFor(code, total) {
  const bands = {};
  const mark = (from, to, band) => {
    for (let i = from; i <= Math.min(to, total); i++) bands[i] = band;
  };
  if (code === 'PL' || code === 'PD' || code === 'SA' || code === 'BL1' || code === 'FL1') {
    mark(1, 4, 'ucl');
    mark(5, 6, 'europa');
    mark(total - 2, total, 'drop');
  } else if (code === 'ISL') {
    mark(1, 2, 'ucl');
    mark(3, 6, 'europa');
    mark(total, total, 'drop');
  } else if (code === 'CL') {
    mark(1, 8, 'ucl');
  }
  return bands;
}

export function formPips(form) {
  if (!form) return '';
  return `<span class="form-line">${String(form)
    .split(',')
    .slice(-5)
    .map((r) => `<span class="pip ${r.trim().toLowerCase()}">${esc(r.trim().charAt(0))}</span>`)
    .join('')}</span>`;
}

export function standingsTableHtml(table, { favourite = null, showForm = true } = {}) {
  if (!table || !table.rows || !table.rows.length) return '';
  const bands = bandsFor(table.competition.code, table.rows.length);
  const rows = table.rows
    .map((r) => {
      const band = bands[r.position] || '';
      const fav = favourite && slugify(r.team.name) === favourite;
      return `
        <tr data-band="${band}"${fav ? ' class="is-fav"' : ''}>
          <td class="pos">${r.position}</td>
          <td class="club"><a href="${teamUrl(r.team.name)}">${crestHtml(r.team)}<span>${esc(r.team.shortName || r.team.name)}</span></a></td>
          <td>${r.played}</td>
          <td>${r.won}</td>
          <td>${r.drawn}</td>
          <td>${r.lost}</td>
          <td class="gd">${r.goalsFor}</td>
          <td class="gd">${r.goalsAgainst}</td>
          <td class="gd">${r.goalDiff > 0 ? '+' : ''}${r.goalDiff}</td>
          <td class="pts">${r.points}</td>
          ${showForm ? `<td>${formPips(r.form)}</td>` : ''}
        </tr>`;
    })
    .join('');

  return `
    <table class="standings">
      <caption>${esc(table.competition.name || '')}${table.matchday ? ` &middot; after matchday ${table.matchday}` : ''}</caption>
      <thead>
        <tr>
          <th scope="col"><span class="sr-only">Position</span>#</th>
          <th scope="col">Club</th>
          <th scope="col">P</th><th scope="col">W</th><th scope="col">D</th><th scope="col">L</th>
          <th scope="col">GF</th><th scope="col">GA</th><th scope="col">GD</th><th scope="col">Pts</th>
          ${showForm ? '<th scope="col">Form</th>' : ''}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

export function bandKeyHtml(code) {
  if (code === 'CL') return '';
  const items =
    code === 'ISL'
      ? [['k-ucl', 'Top two: semi-finals'], ['k-europa', 'Playoff places'], ['k-drop', 'Bottom']]
      : [['k-ucl', 'Champions League'], ['k-europa', 'Europe'], ['k-drop', 'Relegation']];
  return `<div class="band-key">${items
    .map(([cls, label]) => `<span><i class="${cls}"></i>${esc(label)}</span>`)
    .join('')}</div>`;
}

/* ---------------------------------------------------------------- */
/* scorers                                                           */
/* ---------------------------------------------------------------- */

export function scorersHtml(scorers, { limit = 8 } = {}) {
  if (!scorers || !scorers.rows || !scorers.rows.length) return '';
  const rows = scorers.rows.slice(0, limit);
  const max = Math.max(...rows.map((r) => r.goals), 1);
  return `
    <div class="scorers">
      ${rows
        .map(
          (r, i) => `
        <div class="scorer">
          <span class="rank">${String(i + 1).padStart(2, '0')}</span>
          <span class="who">
            <span class="name">${esc(r.player)}</span>
            <span class="club">${esc(r.team)} &middot; ${esc(r.position)}</span>
          </span>
          <span class="goals">${r.goals}<small>G</small></span>
          <span class="bar-track"><span class="bar-fill" data-width="${Math.round((r.goals / max) * 100)}"></span></span>
        </div>`
        )
        .join('')}
    </div>`;
}

/** Bars animate in once the block is on screen. */
export function fillBars(root = document) {
  root.querySelectorAll('.bar-fill').forEach((bar) => {
    const w = bar.dataset.width || '0';
    requestAnimationFrame(() => {
      bar.style.width = `${w}%`;
    });
  });
}


/* ---------------------------------------------------------------- */
/* squad and form guide                                              */
/* ---------------------------------------------------------------- */

/** A club's squad: shirt, name, position, age. Same skeleton as the scorers. */
export function squadHtml(players, { limit = 30 } = {}) {
  if (!players || !players.length) return '';
  const order = { G: 0, GK: 0, D: 1, M: 2, F: 3 };
  const rows = players
    .slice()
    .sort((a, b) => (order[a.position] ?? 4) - (order[b.position] ?? 4) || (a.age || 99) - (b.age || 99))
    .slice(0, limit);
  return `
    <div class="scorers squad">
      ${rows
        .map(
          (p) => `
        <div class="scorer">
          <span class="rank">${esc(p.jersey || '&ndash;')}</span>
          <span class="who">
            <span class="name">${esc(p.name)}</span>
            <span class="club">${esc(p.positionName || p.position || 'Squad')}${p.age ? ` &middot; ${p.age}` : ''}${
            p.country ? ` &middot; ${esc(p.country)}` : ''
          }</span>
          </span>
        </div>`
        )
        .join('')}
    </div>`;
}

/** Last five results for every club, as pips, with the points taken from them. */
export function formGuideHtml(rows, { limit = 10, showBars = true } = {}) {
  if (!rows || !rows.length) return '';
  const shown = rows.slice(0, limit);
  const max = Math.max(...shown.map((r) => r.points || 0), 1);
  return `
    <div class="scorers">
      ${shown
        .map(
          (r, i) => `
        <div class="scorer">
          <span class="rank">${String(i + 1).padStart(2, '0')}</span>
          <span class="who">
            <span class="name">${esc(r.team)}</span>
            <span class="club">${formPips(r.form)}</span>
          </span>
          <span class="goals">${r.points}<small>PTS</small></span>
          ${
            showBars
              ? `<span class="bar-track"><span class="bar-fill" data-width="${Math.round(((r.points || 0) / max) * 100)}"></span></span>`
              : ''
          }
        </div>`
        )
        .join('')}
    </div>`;
}

/** Last five results per club, worked out from the matches already on the page. */
export function formFromMatches(matches, code) {
  const rows = new Map();
  const consider = (m) => {
    if (!m || m.competition.code !== code) return;
    if (m.status !== 'FT' && m.status !== 'LIVE' && m.status !== 'HT') return;
    for (const side of ['home', 'away']) {
      const team = m[side];
      const other = m[side === 'home' ? 'away' : 'home'];
      if (!team || !team.name) continue;
      if (team.score == null || other.score == null) continue;
      if (!rows.has(team.name)) rows.set(team.name, { team: team.name, form: [], points: 0 });
      const row = rows.get(team.name);
      const result = team.score > other.score ? 'W' : team.score < other.score ? 'L' : 'D';
      row.form.push({ result, at: new Date(m.kickoff).getTime() });
    }
  };
  matches.forEach(consider);
  return [...rows.values()]
    .map((row) => {
      const last = row.form.sort((a, b) => a.at - b.at).slice(-5);
      return {
        team: row.team,
        form: last.map((r) => r.result).join(','),
        points: last.reduce((sum, r) => sum + (r.result === 'W' ? 3 : r.result === 'D' ? 1 : 0), 0),
        played: last.length,
      };
    })
    .filter((r) => r.played >= 2)
    .sort((a, b) => b.points - a.points || b.played - a.played);
}
