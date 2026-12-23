import {
  api,
  esc,
  mountNav,
  loadStatus,
  articleCardHtml,
  highlightCardHtml,
  matchRowHtml,
  stripCardHtml,
  categoryLabel,
  timeAgo,
  dayKey,
  dayLabel,
  articleUrl,
  competitionName,
  skeletonList,
  emptyState,
} from './common.js';

mountNav();
loadStatus();

/* ------------------------------------------------------------------ */
/* lead story                                                          */
/* ------------------------------------------------------------------ */

function renderLead(article) {
  const host = document.getElementById('lead');
  if (!article) {
    host.innerHTML = emptyState('No articles yet', 'Add one to data/news.json and refresh.');
    return;
  }
  host.innerHTML = `
    <a class="hero" href="${articleUrl(article)}">
      <div class="hero-bg cover ${esc(article.cover || 'cover-1')}"></div>
      <div class="hero-inner">
        <div class="hero-kicker">
          <span>${esc(categoryLabel(article.category))}</span>
          ${article.competition ? `<span class="sep">/</span><span>${esc(competitionName(article.competition))}</span>` : ''}
          ${article.sample ? '<span class="sep">/</span><span class="dim">Sample story</span>' : ''}
        </div>
        <h1>${esc(article.title)}</h1>
        <p>${esc(article.excerpt)}</p>
        <div class="hero-meta">
          <span>By ${esc(article.author || 'Pitchside')}</span>
          <span class="sep">/</span>
          <span>${esc(timeAgo(article.publishedAt))}</span>
          <span class="sep">/</span>
          <span>${article.readMinutes || 3} min read</span>
        </div>
      </div>
    </a>`;
}

/* ------------------------------------------------------------------ */
/* live strip                                                          */
/* ------------------------------------------------------------------ */

function renderLive(matches) {
  const section = document.getElementById('live-section');
  const strip = document.getElementById('live-strip');
  if (!matches || matches.length === 0) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  strip.innerHTML = matches.map(stripCardHtml).join('');
}

/* ------------------------------------------------------------------ */
/* today + tomorrow                                                    */
/* ------------------------------------------------------------------ */

function renderToday(matches) {
  const host = document.getElementById('today-matches');
  const upcoming = (matches || [])
    .filter((m) => m.status === 'SCHEDULED' || m.status === 'LIVE' || m.status === 'HT')
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff))
    .slice(0, 8);

  if (upcoming.length === 0) {
    host.innerHTML = emptyState('No fixtures in the next week', 'Check the matches page for results.');
    return;
  }

  // group by local calendar day
  const groups = new Map();
  for (const m of upcoming) {
    const key = dayKey(m.kickoff);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }

  host.innerHTML = `<div class="match-list">${[...groups.entries()]
    .map(
      ([key, rows]) =>
        `<div class="list-day">${esc(dayLabel(rows[0].kickoff))}</div>` +
        rows.map(matchRowHtml).join('')
    )
    .join('')}</div>`;
}

/* ------------------------------------------------------------------ */
/* transfer preview                                                    */
/* ------------------------------------------------------------------ */

function renderTransfers(transfers) {
  const host = document.getElementById('transfer-preview');
  const rows = (transfers || []).slice(0, 4);
  if (rows.length === 0) {
    host.innerHTML = emptyState('No transfers yet', 'Add rows to data/transfers.json.');
    return;
  }

  const badgeFor = (status) => {
    if (status === 'done') return '<span class="badge badge-green">Done</span>';
    if (status === 'advanced') return '<span class="badge badge-amber">Advanced</span>';
    if (status === 'failed') return '<span class="badge badge-red">Off</span>';
    return '<span class="badge badge-grey">Rumour</span>';
  };

  host.innerHTML = rows
    .map(
      (t) => `
      <div class="transfer" data-status="${esc(t.status)}">
        <div class="transfer-player">
          ${esc(t.player)}
          <span class="transfer-pos">${esc(t.position || '')}</span>
          ${badgeFor(t.status)}
        </div>
        <div class="transfer-fee">${esc(t.fee || '')}</div>
        <div class="transfer-move">
          <span>${esc(t.from)}</span>
          <span class="arrow">&rarr;</span>
          <span class="to">${esc(t.to)}</span>
        </div>
      </div>`
    )
    .join('');
}

/* ------------------------------------------------------------------ */
/* highlights                                                          */
/* ------------------------------------------------------------------ */

function renderHighlights(highlights) {
  const host = document.getElementById('highlights-grid');
  const rows = (highlights || []).slice(0, 3);
  if (rows.length === 0) {
    host.innerHTML = emptyState('No highlights yet', 'Add rows to data/highlights.json.');
    return;
  }
  host.innerHTML = rows.map(highlightCardHtml).join('');
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

async function boot() {
  document.getElementById('latest-grid').innerHTML = skeletonList(2);
  document.getElementById('today-matches').innerHTML = skeletonList(3);

  const [news, live, today, transfers, highlights] = await Promise.all([
    api('/data/news.json').catch(() => ({ articles: [] })),
    api('/api/matches?view=live').catch(() => ({ matches: [] })),
    api('/api/matches?view=today').catch(() => ({ matches: [] })),
    api('/data/transfers.json').catch(() => ({ transfers: [] })),
    api('/data/highlights.json').catch(() => ({ highlights: [] })),
  ]);

  const articles = (news.articles || []).slice().sort(
    (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)
  );
  const lead = articles.find((a) => a.featured) || articles[0];
  const rest = articles.filter((a) => a !== lead).slice(0, 4);

  renderLead(lead);
  renderLive(live.matches);
  document.getElementById('latest-grid').innerHTML = rest.map(articleCardHtml).join('')
    || emptyState('More stories soon');
  renderToday(today.matches);
  renderTransfers(transfers.transfers);
  renderHighlights(highlights.highlights);
}

boot();
