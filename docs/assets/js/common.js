/**
 * Shared helpers for every page.
 *
 * Plain ES modules - no framework, no build step. The browser loads this file
 * directly, which is why every page includes it with type="module".
 */

/* ---------------------------------------------------------------- */
/* basics                                                            */
/* ---------------------------------------------------------------- */

/** Escape text before putting it in HTML. Stops a stray < in a headline
 *  from breaking the page. */
export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Fetch JSON. This is the static build: there is no server, so the /api/*
 * routes are answered from data/static-api.json, which is generated from the
 * bundled sample data at build time. Nothing here needs a key or a backend.
 */
let staticBundlePromise = null;

function staticBundle() {
  if (!staticBundlePromise) {
    staticBundlePromise = fetch('data/static-api.json', {
      headers: { Accept: 'application/json' },
    }).then((res) => {
      if (!res.ok) throw new Error(`sample data failed with ${res.status}`);
      return res.json();
    });
  }
  return staticBundlePromise;
}

export async function api(path) {
  const [base, qs] = String(path).split('?');

  // Real files (news, transfers, highlights) are served straight from /data.
  if (base.startsWith('/data/')) {
    const res = await fetch(base.slice(1), { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${path} failed with ${res.status}`);
    return res.json();
  }

  const bundle = await staticBundle();

  if (base === '/api/status') return bundle.status;

  if (base === '/api/matches') {
    const view = new URLSearchParams(qs || '').get('view') || 'today';
    return bundle.matches[view] || bundle.matches.today;
  }

  if (base.startsWith('/api/match/')) {
    const id = decodeURIComponent(base.slice('/api/match/'.length));
    return { source: 'sample', match: bundle.matchesById[id] || null };
  }

  if (base === '/api/standings') {
    return { source: 'sample', standings: bundle.standings };
  }

  throw new Error(`No static data for ${path}`);
}

/** First letters of the first two words, e.g. "Manchester City FC" -> "MC". */
export function initials(name) {
  return String(name || '?')
    .replace(/\b(FC|AFC|CF|SC|AC|United|City)\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || '?';
}

/** Team crest with an initials badge behind it, shown if the image fails. */
export function crestHtml(team, className = 'crest') {
  const name = (team && (team.shortName || team.name)) || '';
  const box = `crest-box ${className === 'crest' ? '' : className}`.trim();
  if (!team || !team.crest) {
    return `<span class="crest-fallback" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  return (
    `<span class="${box}" data-initials="${esc(initials(name))}">` +
    `<img src="${esc(team.crest)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` +
    `</span>`
  );
}

/* ---------------------------------------------------------------- */
/* dates                                                             */
/* ---------------------------------------------------------------- */

const DAY_MS = 86400000;

function startOfDay(d) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

/** Local calendar day as YYYY-MM-DD, used to group fixtures. */
export function dayKey(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "Today", "Tomorrow", "Yesterday", or "Sat 27 Dec". */
export function dayLabel(iso) {
  const today = startOfDay(new Date());
  const target = startOfDay(iso);
  const diff = Math.round((target - today) / DAY_MS);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return target.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** Kick-off time in the reader's own timezone, e.g. "01:30". */
export function kickoffTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** "3 hours ago" for article timestamps. */
export function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/* ---------------------------------------------------------------- */
/* matches                                                           */
/* ---------------------------------------------------------------- */

const STATUS_WORDS = {
  SCHEDULED: 'Upcoming',
  LIVE: 'Live',
  HT: 'Half time',
  FT: 'Full time',
  POSTPONED: 'Postponed',
};

export function statusWord(status) {
  return STATUS_WORDS[status] || status;
}

/** The little line on the left of a match row: 67', HT, FT or the kick-off. */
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

const COMP_NAMES = {
  PL: 'Premier League',
  PD: 'La Liga',
  BL1: 'Bundesliga',
  SA: 'Serie A',
  FL1: 'Ligue 1',
  DED: 'Eredivisie',
  PPL: 'Primeira Liga',
  ELC: 'Championship',
  BSA: 'Brasileirao',
  CL: 'Champions League',
  WC: 'World Cup',
  EC: 'European Championship',
  '39': 'Premier League',
  '140': 'La Liga',
  '78': 'Bundesliga',
  '135': 'Serie A',
  '61': 'Ligue 1',
  '2': 'Champions League',
};

/** "PL" -> "Premier League". Falls back to whatever the API called it. */
export function competitionName(code, fallback) {
  return COMP_NAMES[code] || fallback || code || '';
}

/** One fixture row. Used on the matches page and the home page. */
export function matchRowHtml(m, showCompetition = false) {
  const t = timeLabel(m);
  const showScore = hasScore(m) && m.status !== 'SCHEDULED';
  const scoreCell = showScore
    ? `<div class="match-scores">
         <span class="${isLoser('home', m) ? 'is-loser' : ''}">${m.home.score ?? 0}</span>
         <span class="${isLoser('away', m) ? 'is-loser' : ''}">${m.away.score ?? 0}</span>
       </div>`
    : `<div class="match-scores"><span class="dim">&ndash;</span><span class="dim">&ndash;</span></div>`;

  return `
    <a class="match-row${m.status === 'LIVE' || m.status === 'HT' ? ' is-live' : ''}" href="match.html?id=${encodeURIComponent(m.id)}">
      <div class="match-time ${t.cls}">${m.status === 'LIVE' ? '<span class="live-dot"></span>' : ''}${esc(t.text)}${
        showCompetition ? `<span class="match-comp">${esc(m.competition.code || '')}</span>` : ''
      }</div>
      <div class="match-teams">
        <div class="match-team ${isLoser('home', m) ? 'is-loser' : ''}">${crestHtml(m.home)}<span>${esc(m.home.shortName || m.home.name)}</span></div>
        <div class="match-team ${isLoser('away', m) ? 'is-loser' : ''}">${crestHtml(m.away)}<span>${esc(m.away.shortName || m.away.name)}</span></div>
      </div>
      ${scoreCell}
    </a>`;
}

/** The compact card in the horizontal strip at the top of the home page. */
export function stripCardHtml(m) {
  const t = timeLabel(m);
  const live = m.status === 'LIVE' || m.status === 'HT';
  const showScore = hasScore(m) && m.status !== 'SCHEDULED';
  const line = (side, team) => {
    const loser = isLoser(side, m) ? 'is-loser' : '';
    const score = showScore ? `<b class="${loser}">${team.score ?? 0}</b>` : '';
    return `<div class="strip-team ${loser}">${crestHtml(team)}<span class="strip-name">${esc(team.shortName || team.name)}</span>${score}</div>`;
  };
  return `
    <a class="strip-card ${live ? 'is-live' : ''}" href="match.html?id=${encodeURIComponent(m.id)}">
      <div class="strip-top">
        <span>${esc(m.competition.name || '')}</span>
        <span class="${live ? 'strip-live' : ''}">${esc(t.text)}</span>
      </div>
      ${line('home', m.home)}
      ${line('away', m.away)}
    </a>`;
}

/* ---------------------------------------------------------------- */
/* content cards                                                     */
/* ---------------------------------------------------------------- */

const CATEGORY_LABELS = {
  news: 'News',
  transfer: 'Transfers',
  analysis: 'Analysis',
  preview: 'Preview',
  report: 'Report',
};

export function categoryLabel(cat) {
  return CATEGORY_LABELS[cat] || cat || 'News';
}

export function articleUrl(a) {
  return `article.html?id=${encodeURIComponent(a.id)}`;
}

/** Standard article card with a cover on top. */
export function articleCardHtml(a) {
  return `
    <a class="card" href="${articleUrl(a)}">
      <div class="card-media">
        <div class="cover ${esc(a.cover || 'cover-1')}"></div>
        <span class="badge badge-cat">${esc(categoryLabel(a.category))}</span>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(a.title)}</h3>
        <p class="card-excerpt">${esc(a.excerpt)}</p>
        <div class="card-meta">
          ${a.sample ? '<span class="badge badge-grey">Sample</span><span class="sep">&middot;</span>' : ''}
          <span>${esc(timeAgo(a.publishedAt))}</span>
          <span class="sep">&middot;</span>
          <span>${a.readMinutes || 3} min read</span>
        </div>
      </div>
    </a>`;
}

/** Compact list row: small square cover, headline, meta. */
export function rowCardHtml(a) {
  return `
    <a class="card row-card" href="${articleUrl(a)}">
      <div class="thumb"><div class="cover ${esc(a.cover || 'cover-1')}"></div></div>
      <div>
        <h3 class="card-title">${esc(a.title)}</h3>
        <div class="card-meta">
          <span class="badge badge-soft">${esc(categoryLabel(a.category))}</span>
          <span>${esc(timeAgo(a.publishedAt))}</span>
        </div>
      </div>
    </a>`;
}

/** Highlight card. Links out to the official video, never hosts it. */
export function highlightCardHtml(h) {
  const hasVideo = Boolean(h.videoId);
  const href = hasVideo
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(h.videoId)}`
    : h.channelUrl;
  const thumb = hasVideo
    ? `<img src="https://i.ytimg.com/vi/${encodeURIComponent(h.videoId)}/hqdefault.jpg" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
    : `<div class="cover ${esc(h.cover || 'hl-1')}"></div>`;

  return `
    <a class="card hl-card" href="${esc(href)}" target="_blank" rel="noopener noreferrer">
      <div class="hl-media">
        ${thumb}
        <div class="hl-play"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></span></div>
        <div class="hl-channel">${esc(h.channel)}</div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(h.title)}</h3>
        <div class="card-meta">
          <span class="badge badge-soft">${esc(h.competition || 'Highlights')}</span>
          <span>${hasVideo ? 'Watch on YouTube' : 'Official channel'}</span>
        </div>
      </div>
    </a>`;
}

/* ---------------------------------------------------------------- */
/* page chrome                                                       */
/* ---------------------------------------------------------------- */

/** Marks the current page in the nav and tab bar. */
export function mountNav() {
  const here = '/' + (window.location.pathname.split('/').filter(Boolean).pop() || 'index.html');
  const aliases = {
    '/': ['home'],
    '/index.html': ['home'],
    '/index': ['home'],
    '/matches': ['matches'],
    '/match': ['matches'],
    '/transfers': ['transfers'],
    '/highlights': ['highlights'],
  };
  const key = (aliases[here] || [here.replace(/^\//, '').replace(/\.html$/, '')])[0];

  // dateline: today's date, set like the top of a printed sports page
  const today = document.querySelector('[data-today]');
  if (today) {
    today.textContent = new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.dataset.nav === key) link.setAttribute('aria-current', 'page');
  });
}

/**
 * Asks the server what data source is in play and says so in the header,
 * plus a banner when we are on sample data.
 */
export async function loadStatus() {
  const pill = document.querySelector('.source-pill');
  const notice = document.querySelector('.notice');
  let status;
  try {
    status = await api('/api/status');
  } catch {
    return;
  }

  if (pill) {
    pill.dataset.mode = status.mode;
    const label = pill.querySelector('[data-source-label]');
    if (label) label.textContent = status.mode === 'api' ? status.provider : 'Sample data';
  }

  if (notice && status.mode === 'sample') {
    notice.hidden = false;
    const msg = notice.querySelector('[data-notice-text]');
    if (msg) {
      msg.innerHTML =
        '<strong>Showing sample data.</strong> This public copy runs on the bundled demo ' +
        'matches and stories, so scores, tables and transfer notes are examples, not real ' +
        'results. Live scores need the full version running with a football-data.org key.';
    }
  }
  return status;
}

/** Simple loading placeholder for a list. */
export function skeletonList(count = 4) {
  return Array.from({ length: count }, () => '<div class="skeleton skeleton-row"></div>').join('');
}

/** Empty-state block. */
export function emptyState(title, detail = '') {
  return `<div class="empty"><strong>${esc(title)}</strong>${detail ? esc(detail) : ''}</div>`;
}
