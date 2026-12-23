/**
 * Shared helpers for every page.
 *
 * Plain ES modules. No framework, no build step. The site runs two ways:
 *
 *   1. node server.js        - the API routes exist, live data if a key is set
 *   2. plain files on Pages  - no API, so assets/data.js carries the demo data
 *
 * api() is the single place that knows the difference, so no page has to.
 */

import * as feed from './live-feed.js';

/* ---------------------------------------------------------------- */
/* basics                                                            */
/* ---------------------------------------------------------------- */

export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** The bundled demo data, present only on the static build. */
const BUNDLE = typeof window !== 'undefined' ? window.PITCHSIDE_DATA || null : null;

export function isStatic() {
  return Boolean(BUNDLE);
}

/** First letters of the first two words: "Manchester City" -> "MC". */
export function initials(name) {
  const words = String(name || '?')
    .replace(/\b(FC|AFC|CF|SC|AC|United|City|Club|de|the)\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Club mark: a printed monogram, or the crest when the live API supplies one. */
export function crestHtml(team, extraClass = '') {
  const name = (team && (team.shortName || team.name)) || '';
  const cls = `crest-box ${extraClass}`.trim();
  if (!team || !team.crest) {
    return `<span class="crest-fallback ${extraClass}" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  return (
    `<span class="${cls}" data-initials="${esc(initials(name))}">` +
    `<img src="${esc(team.crest)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` +
    `</span>`
  );
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/* ---------------------------------------------------------------- */
/* data access                                                       */
/* ---------------------------------------------------------------- */

/**
 * The live feed, asked first on the published copy.
 *
 * Every route the pages use has an answer here, built from ESPN's public
 * scoreboard service. It returns null when the feed cannot be reached, and
 * then the bundled copy takes over.
 */
async function liveApi(route, params) {
  if (route === '/api/status') {
    await feed.ping();
    return {
      mode: 'api',
      provider: 'ESPN',
      source: 'espn',
      hasKey: false,
      liveIsDelayed: false,
      message: 'Live scores, tables and headlines from ESPN.',
      competitions: feed.LEAGUE_CODES,
      updatedAt: new Date().toISOString(),
    };
  }
  if (route === '/api/matches') {
    const view = params.get('view') || 'today';
    const matches = await feed.matchesView(view);
    return { matches, source: 'espn', updatedAt: new Date().toISOString() };
  }
  if (route.startsWith('/api/match/')) {
    const id = decodeURIComponent(route.slice('/api/match/'.length));
    const match = await feed.getMatch(id);
    return match ? { match, source: 'espn' } : null;
  }
  if (route === '/api/standings') {
    const code = params.get('competition') || 'PL';
    const table = await feed.getStandings(code);
    return table ? { standings: table, competition: code, source: 'espn' } : null;
  }
  if (route === '/api/scorers') {
    return { scorers: null, competition: params.get('competition') || 'PL', source: 'espn' };
  }
  return null;
}

async function staticApi(path) {
  const d = BUNDLE || {};
  const [route, query] = path.split('?');
  const params = new URLSearchParams(query || '');

  // the real feed first: scores, tables and fixtures as they stand now
  const live = await liveApi(route, params).catch(() => null);
  if (live) return live;

  if (route === '/api/status') {
    return {
      mode: 'sample',
      provider: null,
      source: 'sample',
      hasKey: false,
      liveIsDelayed: true,
      message: 'Static copy: bundled demo data, no live feed.',
      builtAt: d.builtAt || null,
    };
  }
  if (route === '/api/matches') {
    const view = params.get('view') || 'today';
    const all = d.matches || [];
    let rows = all;
    if (view === 'live') rows = all.filter((m) => m.status === 'LIVE' || m.status === 'HT');
    if (view === 'recent') rows = all.filter((m) => m.status === 'FT');
    if (view === 'upcoming') rows = all.filter((m) => m.status === 'SCHEDULED');
    return { matches: rows, source: 'sample', updatedAt: d.builtAt || null };
  }
  if (route.startsWith('/api/match/')) {
    const id = decodeURIComponent(route.slice('/api/match/'.length));
    return { match: (d.matches || []).find((m) => m.id === id) || null, source: 'sample' };
  }
  if (route === '/api/standings') {
    const code = params.get('competition') || d.defaultCompetition || 'PL';
    const table = (d.standings || {})[code] || null;
    return { standings: table, competition: code, source: 'sample' };
  }
  if (route === '/api/scorers') {
    const code = params.get('competition') || d.defaultCompetition || 'PL';
    const rows = (d.scorers || {})[code] || null;
    return { scorers: rows, competition: code, source: 'sample' };
  }
  throw new Error(`No static route for ${path}`);
}

/** Fetch JSON from the API, or serve the bundled copy when there is no server. */
export async function api(path) {
  if (BUNDLE) return staticApi(path);
  const res = await fetch(path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} failed with ${res.status}`);
  return res.json();
}

/**
 * The live news, transfer wire and clips, mapped to the shapes the pages
 * already read from /data. Null when the feed is down, so the bundled files
 * still answer.
 */
/**
 * The stories written in this repository (data/news.json). They are the only
 * pages on the site with our own words, so they are never replaced by the
 * wire: they come first, and the feed fills in around them.
 */
async function localStories() {
  try {
    const res = await fetch('data/news.json', { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.articles || []).map((a) => ({ ...a, source: a.source || 'Pitchside' }));
  } catch (e) {
    return [];
  }
}

async function liveContent(name) {
  const news = await feed.getNews();
  const ours = await localStories();
  if (name === 'news') {
    const merged = [...ours, ...news.stories];
    return merged.length ? { articles: merged } : null;
  }
  if (name === 'transfers') {
    const oursTransfers = ours
      .filter((a) => a.category === 'transfer')
      .map((a) => ({
        id: a.id,
        title: a.title,
        excerpt: a.excerpt,
        category: a.category,
        competition: a.competition,
        source: 'Pitchside',
        league: a.competition,
        leagueName: competitionName(a.competition),
        date: String(a.publishedAt).slice(0, 10),
        publishedAt: a.publishedAt,
        article: a.id,
      }));
    const rows = news.stories
      .filter((a) => a.category === 'transfer')
      .map((a) => ({
        id: a.id,
        title: a.title,
        excerpt: a.excerpt,
        category: a.category,
        competition: a.competition,
        source: a.source,
        league: a.competition,
        leagueName: competitionName(a.competition),
        date: String(a.publishedAt).slice(0, 10),
        publishedAt: a.publishedAt,
        url: a.url,
        article: a.id,
      }));
    const all = [...oursTransfers, ...rows];
    return all.length ? { transfers: all } : null;
  }
  if (name === 'highlights') {
    return news.videos.length ? { highlights: news.videos } : null;
  }
  return null;
}

/** Content files (news, transfers, highlights): live when the feed is up, bundled otherwise. */
export async function content(name) {
  if (BUNDLE) {
    const live = await liveContent(name).catch(() => null);
    if (live) return live;
  }
  const res = await fetch(`data/${name}.json`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`data/${name}.json failed with ${res.status}`);
  return res.json();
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

export function dayKey(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dayLabel(iso) {
  const today = startOfDay(new Date());
  const target = startOfDay(iso);
  const diff = Math.round((target - today) / DAY_MS);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return target.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function kickoffTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function kickoffLong(iso) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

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

export function shortDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** "2d 04h 11m" until a kick-off, or null once it has passed. */
export function untilParts(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60000);
  return {
    d: Math.floor(totalMinutes / 1440),
    h: Math.floor((totalMinutes % 1440) / 60),
    m: totalMinutes % 60,
    ms,
  };
}

export function countdownHtml(iso) {
  const p = untilParts(iso);
  if (!p) return '<span class="countdown is-soon">kick-off</span>';
  const soon = p.d === 0 && p.h < 3;
  const bits = [];
  if (p.d) bits.push(`${p.d}<span class="unit">d</span>`);
  bits.push(`${String(p.h).padStart(2, '0')}<span class="unit">h</span>`);
  bits.push(`${String(p.m).padStart(2, '0')}<span class="unit">m</span>`);
  return `<span class="countdown ${soon ? 'is-soon' : ''}">${bits.join(' ')}</span>`;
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

export function isLive(m) {
  return m && (m.status === 'LIVE' || m.status === 'HT');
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
  ISL: 'Indian Super League',
  '39': 'Premier League',
  '140': 'La Liga',
  '78': 'Bundesliga',
  '135': 'Serie A',
  '61': 'Ligue 1',
  '2': 'Champions League',
  '323': 'Indian Super League',
};

export function competitionName(code, fallback) {
  return COMP_NAMES[code] || fallback || code || '';
}

/** Short league label used on filters and rows. */
export function competitionShort(code, fallback) {
  if (code === 'ISL') return 'ISL';
  if (code === 'CL') return 'UCL';
  return code || fallback || '';
}

export function scoreText(m) {
  if (m.home.score == null && m.away.score == null) return '';
  return `${m.home.score ?? 0}-${m.away.score ?? 0}`;
}

/* ---------------------------------------------------------------- */
/* page chrome                                                       */
/* ---------------------------------------------------------------- */

const NAV_ALIASES = {
  '/': 'home',
  '/index.html': 'home',
  '/index': 'home',
  '/matches': 'matches',
  '/matches.html': 'matches',
  '/match': 'matches',
  '/match.html': 'matches',
  '/tables': 'tables',
  '/tables.html': 'tables',
  '/team': 'tables',
  '/team.html': 'tables',
  '/transfers': 'transfers',
  '/transfers.html': 'transfers',
  '/highlights': 'highlights',
  '/highlights.html': 'highlights',
  '/search': 'search',
  '/search.html': 'search',
  '/article': 'home',
  '/article.html': 'home',
};

export function mountNav() {
  const path = window.location.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
  const key = NAV_ALIASES[path] || NAV_ALIASES[`${path}.html`] || path.replace(/^\//, '');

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

  const search = document.querySelector('[data-search-input]');
  if (search) {
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== search && !/input|textarea/i.test(document.activeElement.tagName)) {
        e.preventDefault();
        search.focus();
      }
    });
  }
}

const THEME_KEY = 'pitchside-theme';
const THEME_COLOR = { paper: '#f4f0e4', night: '#0d0f0d' };

/** Paper or night. The head script has already picked one before paint; this
 *  keeps the button, the browser chrome colour and the stored choice in step,
 *  and switches with a circle that opens out of the button itself. */
export function initTheme() {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');

  const current = () => (root.getAttribute('data-theme') === 'night' ? 'night' : 'paper');

  const paint = (theme) => {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme === 'night' ? 'dark' : 'light';
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
    document.querySelectorAll('[data-theme-toggle]').forEach(sync);
  };

  const sync = (btn) => {
    const night = current() === 'night';
    btn.setAttribute('aria-pressed', String(night));
    btn.title = night ? 'Switch to the paper edition' : 'Switch to the night edition';
    const label = btn.querySelector('.label');
    if (label) label.textContent = night ? 'Paper' : 'Night';
    const sr = btn.querySelector('.sr-only');
    if (sr) sr.textContent = night ? 'Switch to the paper edition' : 'Switch to the night edition';
  };

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    sync(btn);
    btn.addEventListener('click', () => {
      const next = current() === 'night' ? 'paper' : 'night';
      const commit = () => {
        paint(next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      };

      if (!document.startViewTransition || reduce) {
        commit();
        return;
      }

      const box = btn.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      root.classList.add('theme-transition');
      const transition = document.startViewTransition(commit);
      transition.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 520, easing: 'cubic-bezier(.2,.75,.2,1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      transition.finished.finally(() => root.classList.remove('theme-transition'));
    });
  });

  paint(current());
}

/** Small bits of chrome every page shares: the masthead that tightens as you
 *  scroll, the hairline progress bar, and the numbers that count up. */
export function mountChrome() {
  const header = document.querySelector('.site-header');
  const bar = document.querySelector('[data-page-progress] i');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let queued = false;
  const update = () => {
    queued = false;
    const y = window.scrollY || document.documentElement.scrollTop;
    if (header) document.body.classList.toggle('is-scrolled', y > 24);
    if (bar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      bar.style.transform = `scaleX(${p})`;
    }
  };
  const onScroll = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  mountCounts();
}

/** Numbers that run up to their value once. Markup: <span data-countup="7">. */
export function mountCounts(root = document) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelectorAll('[data-countup]').forEach((el) => {
    if (el.dataset.counted === 'yes') return;
    el.dataset.counted = 'yes';
    const target = Number(el.dataset.countup);
    if (!Number.isFinite(target)) return;
    if (reduce) { el.textContent = String(target); return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 700);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/* ---------------------------------------------------------------- */
/* favourite club                                                    */
/* ---------------------------------------------------------------- */

const FAV_KEY = 'pitchside-favourite';

/** The reader's club: { slug, name, league } or null. */
export function getFavourite() {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY) || 'null');
  } catch {
    return null;
  }
}

export function isFavourite(slug) {
  const fav = getFavourite();
  return Boolean(fav && fav.slug === slug);
}

/** Toggling the same club twice clears it. */
export function setFavourite(team) {
  const current = getFavourite();
  if (current && current.slug === team.slug) localStorage.removeItem(FAV_KEY);
  else localStorage.setItem(FAV_KEY, JSON.stringify(team));
  return getFavourite();
}

export function mountFavButtons() {
  document.querySelectorAll('[data-fav]').forEach((btn) => {
    const slug = btn.dataset.fav;
    const sync = () => btn.setAttribute('aria-pressed', String(isFavourite(slug)));
    sync();
    btn.addEventListener('click', () => {
      setFavourite({
        slug,
        name: btn.dataset.favName || slug,
        league: btn.dataset.favLeague || '',
      });
      document.querySelectorAll('[data-fav]').forEach((other) => {
        other.setAttribute('aria-pressed', String(isFavourite(other.dataset.fav)));
      });
      document.dispatchEvent(new CustomEvent('fav:change', { detail: getFavourite() }));
    });
  });
}

/* ---------------------------------------------------------------- */
/* reveal on scroll                                                  */
/* ---------------------------------------------------------------- */

export function mountReveal(root = document) {
  const nodes = Array.from(root.querySelectorAll('.reveal:not(.is-visible)'));
  if (!nodes.length) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    nodes.forEach((n) => n.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
  );
  nodes.forEach((n) => io.observe(n));
}

/* ---------------------------------------------------------------- */
/* status line                                                       */
/* ---------------------------------------------------------------- */

export async function loadStatus() {
  const pill = document.querySelector('.source-pill');
  const notice = document.querySelector('.notice');
  let status;
  try {
    status = await api('/api/status');
  } catch {
    return null;
  }

  if (pill) {
    pill.dataset.mode = status.mode;
    const label = pill.querySelector('[data-source-label]');
    if (label) label.textContent = status.mode === 'api' ? status.provider : 'Demo data';
  }

  if (notice) {
    if (status.mode === 'sample') {
      notice.hidden = false;
      const msg = notice.querySelector('[data-notice-text]');
      if (msg) {
        msg.innerHTML = isStatic()
          ? '<strong>Demo edition.</strong> Every score, table and transfer on this page is made-up sample data. ' +
            'Run the server version with a football-data.org key for real fixtures and scores.'
          : '<strong>Demo data.</strong> No key in <code>.env</code>, so the site is showing its sample matches. ' +
            'Add a free football-data.org key and restart to see real ones.';
      }
    } else {
      notice.hidden = true;
    }
  }
  return status;
}

export function emptyState(title, detail = '') {
  return `<div class="empty"><strong>${esc(title)}</strong>${detail ? esc(detail) : ''}</div>`;
}

export function skeletonList(count = 4) {
  return Array.from({ length: count }, () => '<div class="skeleton skeleton-row"></div>').join('');
}

/** Store a value on the element for the next page, e.g. a team slug. */
export function teamUrl(name) {
  return `team.html?t=${encodeURIComponent(slugify(name))}`;
}
