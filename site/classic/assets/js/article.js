import {
  api,
  esc,
  mountNav,
  loadStatus,
  categoryLabel,
  competitionName,
  articleCardHtml,
  emptyState,
} from './common.js';

mountNav();
loadStatus();

const host = document.getElementById('article');
const relatedSection = document.getElementById('related-section');
const relatedGrid = document.getElementById('related-grid');

const id = new URLSearchParams(location.search).get('id');

function publishedLabel(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function render(a) {
  document.title = `${a.title} - Pitchside`;

  host.innerHTML = `
    <div class="article-header">
      <div class="article-kicker">
        <span class="badge badge-cat">${esc(categoryLabel(a.category))}</span>
        ${a.sample ? '<span class="badge badge-grey">Sample content</span>' : ''}
        ${a.competition ? `<span>${esc(competitionName(a.competition))}</span>` : ''}
      </div>
      <h1 class="article-title">${esc(a.title)}</h1>
      <p class="article-standfirst">${esc(a.excerpt)}</p>
      <div class="article-byline">
        <span>By ${esc(a.author || 'Pitchside')}</span>
        <span>${esc(publishedLabel(a.publishedAt))}</span>
        <span>${a.readMinutes || 3} min read</span>
      </div>
    </div>

    <div class="article-hero">
      <div class="cover ${esc(a.cover || 'cover-1')}"></div>
    </div>

    <div class="article-body">
      ${(a.body || []).map((p) => `<p>${esc(p)}</p>`).join('')}
    </div>

    ${
      a.tags && a.tags.length
        ? `<div class="article-tags">${a.tags
            .map((t) => `<span class="badge badge-soft">${esc(t)}</span>`)
            .join('')}</div>`
        : ''
    }`;
}

function renderRelated(articles, current) {
  const rows = articles.filter((a) => a.id !== current.id).slice(0, 2);
  if (rows.length === 0) return;
  relatedSection.hidden = false;
  relatedGrid.innerHTML = rows.map(articleCardHtml).join('');
}

async function boot() {
  const data = await api('/data/news.json').catch(() => ({ articles: [] }));
  const articles = data.articles || [];
  const article = articles.find((a) => a.id === id);

  if (!article) {
    host.innerHTML = emptyState(
      'Story not found',
      'The link may be out of date, or the article was removed from data/news.json.'
    );
    return;
  }

  render(article);
  renderRelated(
    articles.slice().sort((x, y) => new Date(y.publishedAt) - new Date(x.publishedAt)),
    article
  );
}

boot();
