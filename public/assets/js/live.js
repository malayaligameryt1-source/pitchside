/**
 * The live rail and the small clocks.
 *
 * Two modes, and the page always says which one it is in:
 *
 *   live  - the feed is up. The rail asks ESPN every 40 seconds and shows what
 *           the feed says, with the time of the last successful update.
 *   demo  - the feed is unreachable. The page falls back to the bundled copy
 *           and the rail says "simulated", so nobody mistakes it for a score.
 */

import { api, isLive, esc } from './common.js';
import * as feed from './live-feed.js';
import { railItemHtml } from './cards.js';

function secondsAgo(date) {
  if (!date) return 'not yet';
  const s = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return `${m} min ago`;
}

function kickoffSoon(a, b) {
  return new Date(a.kickoff) - new Date(b.kickoff);
}

/**
 * @param {object} opts
 * @param {HTMLElement} opts.mount   the .rail-inner element
 * @param {HTMLElement} [opts.meta]  the right-hand label
 * @param {object} [opts.status]     result of loadStatus(), decides the mode
 * @param {function} [opts.onUpdate] called with the match list after each update
 */
export async function mountRail({ mount, meta, status, onUpdate }) {
  if (!mount) return null;

  const mode = status && status.mode === 'api' ? 'live' : 'demo';
  let matches = [];
  let lastPoll = null;
  let goalId = null;
  const seen = new Map();

  function render() {
    const live = matches.filter(isLive);
    const upcoming = matches
      .filter((m) => m.status === 'SCHEDULED' && new Date(m.kickoff).getTime() > Date.now() - 15 * 60 * 1000)
      .sort(kickoffSoon);
    const rows = live.length ? live.slice(0, 12) : upcoming.slice(0, 12);

    mount.innerHTML = `
      <span class="rail-flag"><span class="live-dot"></span>${
        mode === 'live' ? (live.length ? 'Live' : 'Next up') : 'Demo live'
      }</span>
      ${rows.map((m) => railItemHtml(m, { flash: m.id === goalId })).join('') ||
        '<span class="rail-item"><span class="vs">No matches in the next few days</span></span>'}`;

    if (meta) {
      meta.innerHTML =
        mode === 'live'
          ? `<span class="demo-flag">ESPN</span><span data-rail-updated>updated ${esc(secondsAgo(lastPoll))}</span>`
          : `<span class="demo-flag">Simulated</span><span data-rail-updated>feed unavailable</span>`;
    }
    if (onUpdate) onUpdate(matches, mode);
  }

  async function poll() {
    try {
      matches = await feed.refreshLive();
      // a new goal flashes the row
      let scored = null;
      for (const m of matches) {
        const before = seen.get(m.id);
        const goals = (m.home.score || 0) + (m.away.score || 0);
        if (before !== undefined && goals > before && isLive(m)) scored = m.id;
        seen.set(m.id, goals);
      }
      goalId = scored;
      lastPoll = new Date();
      render();
      document.dispatchEvent(new CustomEvent('rail:tick', { detail: matches }));
      if (goalId) setTimeout(() => { goalId = null; render(); }, 2000);
    } catch {
      /* leave the last good rail on screen */
    }
  }

  /* ---- demo mode: the feed is down, so advance the clock locally ---- */
  function simulate() {
    let scored = null;
    for (const m of matches) {
      if (!isLive(m)) continue;
      if (m.status === 'HT') {
        m.status = 'LIVE';
        m.minute = 46;
        continue;
      }
      m.minute = (m.minute || 0) + 1;
      if (m.minute >= 90) {
        m.status = 'FT';
        m.minute = null;
        continue;
      }
      if (Math.random() < 0.05) {
        const side = Math.random() < 0.5 ? 'home' : 'away';
        m[side].score = (m[side].score || 0) + 1;
        scored = m.id;
      }
    }
    goalId = scored;
    render();
    if (goalId) setTimeout(() => { goalId = null; }, 1800);
    document.dispatchEvent(new CustomEvent('rail:tick', { detail: matches }));
  }

  render();
  if (mode === 'live') {
    await poll();
    setInterval(poll, 40000);
  } else {
    const res = await api('/api/matches?view=today').catch(() => ({ matches: [] }));
    matches = (res.matches || []).map((m) => ({ ...m }));
    render();
    setInterval(simulate, 12000);
  }

  // the "updated 12s ago" line keeps counting even when nothing else moves
  setInterval(() => {
    const el = meta && meta.querySelector('[data-rail-updated]');
    if (el && mode === 'live') el.textContent = `updated ${secondsAgo(lastPoll)}`;
  }, 5000);

  return { get matches() { return matches; }, mode };
}

/** Live clocks on the page: [data-countdown="2026-12-24T15:00:00Z"]. */
export function mountCountdowns() {
  const nodes = Array.from(document.querySelectorAll('[data-countdown]'));
  if (!nodes.length) return;
  const tick = () => {
    nodes.forEach((el) => {
      const iso = el.dataset.countdown;
      const ms = new Date(iso).getTime() - Date.now();
      if (!Number.isFinite(ms)) return;
      if (ms <= 0) {
        el.innerHTML = '<span class="countdown is-soon">under way</span>';
        return;
      }
      const totalMinutes = Math.floor(ms / 60000);
      const d = Math.floor(totalMinutes / 1440);
      const h = Math.floor((totalMinutes % 1440) / 60);
      const m = totalMinutes % 60;
      const soon = d === 0 && h < 3;
      const bits = [];
      if (d) bits.push(`${d}<span class="unit">d</span>`);
      bits.push(`${String(h).padStart(2, '0')}<span class="unit">h</span>`);
      bits.push(`${String(m).padStart(2, '0')}<span class="unit">m</span>`);
      el.innerHTML = `<span class="countdown ${soon ? 'is-soon' : ''}">${bits.join(' ')}</span>`;
    });
  };
  tick();
  setInterval(tick, 20000);
}

/** The red line at the top of an article that tracks how far you have read. */
export function mountProgress() {
  const bar = document.querySelector('[data-progress]');
  if (!bar) return;
  const update = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    bar.style.width = `${pct}%`;
    bar.setAttribute('aria-valuenow', String(Math.round(pct)));
  };
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
}
