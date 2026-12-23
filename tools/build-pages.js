'use strict';

/**
 * Assembles public/*.html from the shell below plus the fragments in
 * site/pages/. Edit a fragment, run `node tools/build-pages.js`, done.
 *
 * Why: the header, footer and tab bar are the same on every page. Copying them
 * into nine files by hand is how they drift apart.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PAGES = path.join(ROOT, 'site', 'pages');
const OUT = path.join(ROOT, 'public');

const SEARCH_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`;
const MOON_ICON = `<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4a7 7 0 1010.5 10.5z"/></svg>`;
const SUN_ICON = `<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/></svg>`;

/*
 * Where the site actually lives. Every canonical, sitemap and share URL is
 * built from this, so a move to a real domain is one constant and a rebuild.
 * Override it for a preview build with PITCHSIDE_SITE=... node tools/build-pages.js
 */
const SITE = (process.env.PITCHSIDE_SITE || 'https://malayaligameryt1-source.github.io/pitchside').replace(/\/$/, '');
const SITE_NAME = 'Pitchside';
const SHARE_IMAGE = `${SITE}/assets/img/share-1200x630.png`;
const LOGO = `${SITE}/assets/img/favicon-512.png`;
const SHARE_ALT = 'Pitchside: a printed football paper on a screen, with live scores and league tables';

/** Escape a value for use inside an HTML attribute. */
function attr(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function canonicalFor(page) {
  return page === 'index.html' ? `${SITE}/` : `${SITE}/${page}`;
}

/**
 * The site-wide graph: who publishes this, what the site is, and the page
 * itself. Per-page types (a story, a match, a club) are added by the page's
 * own module at run time, because only the browser knows which story it is.
 */
function structuredData({ page, title, desc, canonical }) {
  const org = {
    '@type': 'NewsMediaOrganization',
    '@id': `${SITE}/#org`,
    name: SITE_NAME,
    url: `${SITE}/`,
    description: 'A football paper for the screen: live scores, league tables, transfers and news, Kerala edition.',
    logo: { '@type': 'ImageObject', url: LOGO, width: 512, height: 512 },
  };
  const site = {
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    url: `${SITE}/`,
    name: SITE_NAME,
    inLanguage: 'en-IN',
    publisher: { '@id': `${SITE}/#org` },
  };
  // the search page reads ?q=, so the sitelinks search box is real, not decoration
  if (page === 'index.html') {
    site.potentialAction = {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/search.html?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    };
  }
  const webpage = {
    '@type': 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: title,
    description: desc,
    isPartOf: { '@id': `${SITE}/#website` },
    inLanguage: 'en-IN',
    primaryImageOfPage: { '@type': 'ImageObject', url: SHARE_IMAGE },
  };
  return { '@context': 'https://schema.org', '@graph': [org, site, webpage] };
}

function shell({ title, desc, script, body, bodyClass = '', page = 'index.html', type = 'website', robots = 'index,follow,max-image-preview:large,max-snippet:-1', preload = '' }) {
  const canonical = canonicalFor(page);
  const jsonLd = JSON.stringify(structuredData({ page, title, desc, canonical }));
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${attr(title)}</title>
  <meta name="description" content="${attr(desc)}">
  <link rel="canonical" href="${attr(canonical)}">
  <meta name="robots" content="${robots}">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f4f0e4">
  <meta name="apple-mobile-web-app-title" content="Pitchside">

  <!-- share cards -->
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="Pitchside">
  <meta property="og:locale" content="en_IN">
  <meta property="og:title" content="${attr(title)}">
  <meta property="og:description" content="${attr(desc)}">
  <meta property="og:url" content="${attr(canonical)}">
  <meta property="og:image" content="${SHARE_IMAGE}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${attr(SHARE_ALT)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${attr(title)}">
  <meta name="twitter:description" content="${attr(desc)}">
  <meta name="twitter:image" content="${SHARE_IMAGE}">
  <meta name="twitter:image:alt" content="${attr(SHARE_ALT)}">

  <!-- the scores and crests come from ESPN, so start those connections early -->
  <link rel="preconnect" href="https://site.api.espn.com">
  <link rel="preconnect" href="https://a.espncdn.com" crossorigin>
  <link rel="dns-prefetch" href="https://site.web.api.espn.com">
  <link rel="dns-prefetch" href="https://i.ytimg.com">

  ${
    preload
      ? `<link rel="preload" as="image" href="${attr(preload)}" fetchpriority="high">\n  `
      : ''
  }<script type="application/ld+json">${jsonLd}</script>
  <script>
    /* Paper or night, decided before the first paint so nothing flashes. */
    (function () {
      try {
        var saved = localStorage.getItem('pitchside-theme');
        var night = saved ? saved === 'night' : window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', night ? 'night' : 'paper');
        document.documentElement.style.colorScheme = night ? 'dark' : 'light';
      } catch (e) {}
    })();
  </script>
  <link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="assets/img/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="stylesheet" href="assets/css/style.css">
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
  <div class="page-progress" data-page-progress aria-hidden="true"><i></i></div>
  <a class="skip-link" href="#main">Skip to content</a>

  <header class="site-header">
    <div class="wrap">
      <a class="brand" href="index.html">
        <span class="brand-name">Pitch<span>side</span></span>
      </a>
      <nav class="top-nav" aria-label="Main">
        <a href="index.html" data-nav="home">Home</a>
        <a href="matches.html" data-nav="matches">Matches</a>
        <a href="tables.html" data-nav="tables">Tables</a>
        <a href="transfers.html" data-nav="transfers">Transfers</a>
        <a href="highlights.html" data-nav="highlights">Highlights</a>
      </nav>
      <div class="header-spacer"></div>
      <span class="source-pill" data-mode="sample">
        <span class="dot"></span>
        <span data-source-label>Loading</span>
      </span>
      <div class="masthead-tools">
        <a class="icon-btn" href="search.html" data-nav="search" aria-label="Search stories">
          ${SEARCH_ICON}<span class="label">Search</span>
        </a>
        <button class="icon-btn" type="button" data-theme-toggle aria-pressed="false">
          ${MOON_ICON}${SUN_ICON}<span class="label">Night</span><span class="sr-only">Switch to the night edition</span>
        </button>
      </div>
    </div>
  </header>

  <div class="rail" aria-label="Scores rail">
    <div class="wrap">
      <div class="rail-inner" data-rail></div>
      <div class="rail-meta" data-rail-meta></div>
    </div>
  </div>

  <div class="dateline">
    <div class="wrap">
      <span data-today>Football</span>
      <span class="spacer"></span>
      <span class="tick"><i></i>Live scores</span>
      <span>Kerala edition</span>
    </div>
  </div>

  <main class="wrap page" id="main">
${body}
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <p><strong>Pitchside</strong> &middot; Football news, transfers, scores and tables. Plain HTML, CSS and JavaScript: no framework, no fonts to download, no tracking.</p>
      <p>Match video is copyrighted and stays with the clubs and leagues. Every highlights card opens the official upload.</p>
      <p>Scores, fixtures, tables, squads and headlines are read live from <a href="https://www.espn.com/soccer/" target="_blank" rel="noopener">ESPN</a>'s public feed by your own browser. Headlines and opening lines link to the full report on ESPN: those words and pictures are ESPN's, not ours. Pitchside is a demo and not an official results service.</p>
      <p class="footer-classic">The first version of this site is still up: <a href="classic/index.html">open the original edition</a>.</p>
      <p class="footer-credits">Pictures are file photographs, not match pictures of the teams we write about, and every one is captioned as such. Photographers and licences: <a href="credits.html">picture credits</a>.</p>
    </div>
  </footer>

  <nav class="tabbar" aria-label="Sections">
    <a href="index.html" data-nav="home">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5V21a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1V10.5z"/></svg>
      Home
    </a>
    <a href="matches.html" data-nav="matches">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10l4-3z"/></svg>
      Scores
    </a>
    <a href="tables.html" data-nav="tables">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      Tables
    </a>
    <a href="transfers.html" data-nav="transfers">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>
      Transfers
    </a>
    <a href="highlights.html" data-nav="highlights">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M11 9.5l4 2.5-4 2.5v-5z" fill="currentColor" stroke="none"/></svg>
      Video
    </a>
  </nav>

  <script type="module" src="assets/js/${script}"></script>
</body>
</html>
`;
}

const files = fs.readdirSync(PAGES).filter((f) => f.endsWith('.html'));
let count = 0;

for (const file of files) {
  const raw = fs.readFileSync(path.join(PAGES, file), 'utf8');
  const meta = {};
  const body = raw.replace(/^<!--(\w+):\s*([\s\S]*?)-->\s*$/gm, (m, key, value) => {
    meta[key] = value.trim();
    return '';
  });
  if (!meta.title || !meta.script) {
    throw new Error(`${file}: needs a title and a script comment at the top`);
  }
  const html = shell({
    title: meta.title,
    desc: meta.desc || '',
    script: meta.script,
    body: body.trim(),
    bodyClass: meta.bodyClass || '',
    page: file,
    type: meta.type || 'website',
    robots: meta.robots || undefined,
    preload: meta.preload || '',
  });
  fs.writeFileSync(path.join(OUT, file), html);
  count += 1;
}

console.log(`build-pages: wrote ${count} pages to public/`);
