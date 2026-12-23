'use strict';

/**
 * The paper's identity, in one place.
 *
 * These are the same values as docs/assets/css/style.css: newsprint ground,
 * ink, one red, hairline rules, serif for anything you read and uppercase sans
 * for anything you scan. Nothing here is downloaded at run time - the two
 * typefaces are bundled in tools/instagram/fonts (SIL Open Font License) so a
 * card looks the same on this machine and on a GitHub runner.
 */

const path = require('path');

const FONTS = path.join(__dirname, '..', 'fonts');

const C = {
  paper: '#f4f0e4',
  paper2: '#ebe5d5',
  paper3: '#e0d9c5',
  ink: '#16140e',
  ink2: '#3e3a2f',
  ink3: '#6d6757',
  rule: '#c3bba5',
  rule2: '#a79e86',
  red: '#b3261e',
  redSoft: '#f2e2dd',
  redDeep: '#8a1b15',
  green: '#1f4a37',
};

/** Where the paper lives. Override with SITE_URL when the domain changes. */
const SITE_URL = (process.env.SITE_URL || 'https://malayaligameryt1-source.github.io/pitchside').replace(/\/$/, '');

/** The handle written on the cards. Set IG_HANDLE when the account exists. */
const HANDLE = process.env.IG_HANDLE || 'pitchside';

/** Hashtags per competition, plus the paper's own. Edit freely. */
const TAGS = {
  ISL: ['#ISL', '#IndianFootball', '#KeralaBlasters', '#Kerala', '#Pitchside'],
  PL: ['#PremierLeague', '#EPL', '#Pitchside'],
  PD: ['#LaLiga', '#Pitchside'],
  SA: ['#SerieA', '#Pitchside'],
  BL1: ['#Bundesliga', '#Pitchside'],
  FL1: ['#Ligue1', '#Pitchside'],
  CL: ['#ChampionsLeague', '#UCL', '#Pitchside'],
  default: ['#Football', '#Pitchside'],
};

/** The hashtag line for a card from this competition. */
function tags(code, extra = []) {
  const base = TAGS[code] || TAGS.default;
  return [...new Set([...base, ...extra])].join(' ');
}

const HASHTAGS = TAGS.ISL;

const FONT_FACE = `
  @font-face {
    font-family: "Gelasio";
    src: url("file://${path.join(FONTS, 'Gelasio.ttf')}") format("truetype");
    font-weight: 400 700;
    font-style: normal;
    font-display: block;
  }
  @font-face {
    font-family: "Inter";
    src: url("file://${path.join(FONTS, 'Inter.ttf')}") format("truetype");
    font-weight: 100 900;
    font-style: normal;
    font-display: block;
  }
`;

const esc = (value) =>
  String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** 21:05 on 23 Dec, in the reader's clock (IST unless TZ says otherwise). */
function kickoffLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(d);
  const day = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(d);
  return { time, day, stamp: `${day}, ${time} IST` };
}

/** Today, as the paper prints it: Wed 23 Dec. */
function dateStamp(date = new Date()) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  })
    .format(date)
    .toUpperCase();
}

/** The masthead strip every card wears. */
function masthead(right) {
  return `
    <header class="masthead">
      <div class="wordmark">Pitch<span class="dot">.</span>side</div>
      <div class="masthead-right">${esc(right || '')}</div>
    </header>`;
}

/** A newspaper footer: the rule, the credit, the promise of more. */
function colophon(left, right) {
  return `
    <footer class="colophon">
      <span>${esc(left)}</span>
      <span>${esc(right || SITE_URL.replace(/^https?:\/\//, ''))}</span>
    </footer>`;
}

/** The page every card is drawn on. Sizes are fixed pixels: an image, not a screen. */
function page({ width, height, body, kicker, kickerRight, footLeft, footRight, stamp }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  ${FONT_FACE}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: ${width}px;
    height: ${height}px;
    background: ${C.paper};
    color: ${C.ink};
    -webkit-font-smoothing: antialiased;
    text-rendering: geometricPrecision;
  }
  .sheet {
    position: relative;
    width: ${width}px;
    height: ${height}px;
    padding: 56px 64px 52px;
    display: flex;
    flex-direction: column;
    background:
      radial-gradient(120% 90% at 8% 0%, rgba(255,255,255,.5), rgba(255,255,255,0) 60%),
      ${C.paper};
  }
  .sheet::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid ${C.rule};
    pointer-events: none;
  }
  .masthead {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-bottom: 16px;
    border-bottom: 3px solid ${C.ink};
  }
  .wordmark {
    font-family: "Gelasio", Georgia, serif;
    font-weight: 700;
    font-size: 40px;
    letter-spacing: -0.015em;
    line-height: 1;
  }
  .wordmark .dot { color: ${C.red}; }
  .masthead-right {
    font-family: "Inter", sans-serif;
    font-weight: 600;
    font-size: 19px;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: ${C.ink3};
  }
  .kicker {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 24px;
    padding: 22px 0 18px;
    border-bottom: 1px solid ${C.rule};
    font-family: "Inter", sans-serif;
    font-weight: 700;
    font-size: 22px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: ${C.red};
  }
  .kicker .kicker-right { color: ${C.ink2}; letter-spacing: 0.14em; }
  .body { flex: 1; display: flex; flex-direction: column; justify-content: center; }
  .colophon {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 20px;
    padding-top: 14px;
    border-top: 1px solid ${C.rule2};
    font-family: "Inter", sans-serif;
    font-weight: 500;
    font-size: 18px;
    letter-spacing: 0.06em;
    color: ${C.ink3};
  }
  .num { font-variant-numeric: tabular-nums lining-nums; }
</style>
</head>
<body>
  <div class="sheet">
    ${masthead(stamp || dateStamp())}
    ${kicker ? `<div class="kicker"><span>${esc(kicker)}</span><span class="kicker-right">${esc(kickerRight || '')}</span></div>` : ''}
    <div class="body">${body}</div>
    ${colophon(footLeft, footRight)}
  </div>
</body>
</html>`;
}

module.exports = { C, SITE_URL, HANDLE, HASHTAGS, TAGS, tags, FONT_FACE, esc, kickoffLabel, dateStamp, masthead, colophon, page, FONTS };
