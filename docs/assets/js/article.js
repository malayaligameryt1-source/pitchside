/** A story: reading progress, a pull quote, and what to read next. */

import { content, esc, timeAgo, emptyState, mountReveal } from './common.js';
import { articleCardHtml, categoryLabel, articleUrl } from './cards.js';
import { PHOTOS, photoImg, photoForArticle, photoCreditHtml } from './photos.js';
import { boot } from './page.js';
import { mountProgress } from './live.js';
import { SITE, SHARE_IMAGE, setPageSeo, breadcrumbs } from './seo.js';

const id = new URLSearchParams(window.location.search).get('id') || '';

function firstSentence(text) {
  const m = String(text || '').match(/^(.{40,180}?[.!?])\s/);
  return m ? m[1] : String(text || '').slice(0, 140);
}

function render(a, all) {
  document.title = `${a.title} - Pitchside`;

  // What this page is, for a search engine and for a share card. A story from
  // the wire is a page about someone else's report, and says so; a story
  // written here is marked up as ours.
  const canonical = `${SITE}/article.html?id=${encodeURIComponent(a.id)}`;
  const shareImage = a.image || SHARE_IMAGE;
  const ours = !a.url && Array.isArray(a.body) && a.body.length > 0;
  setPageSeo({
    title: `${a.title} - Pitchside`,
    description: a.excerpt || 'Football news and analysis on Pitchside.',
    canonical,
    image: shareImage,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ours
          ? {
              '@type': 'NewsArticle',
              '@id': `${canonical}#story`,
              headline: a.title,
              description: a.excerpt || '',
              url: canonical,
              mainEntityOfPage: canonical,
              datePublished: a.publishedAt,
              dateModified: a.publishedAt,
              articleSection: categoryLabel(a.category),
              inLanguage: 'en-IN',
              image: [shareImage],
              author: { '@type': 'Person', name: a.author || 'Pitchside' },
              publisher: {
                '@type': 'NewsMediaOrganization',
                name: 'Pitchside',
                logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/favicon-512.png`, width: 512, height: 512 },
              },
            }
          : {
              '@type': 'WebPage',
              '@id': `${canonical}#story`,
              url: canonical,
              name: a.title,
              description: a.excerpt || '',
              inLanguage: 'en-IN',
              isBasedOn: a.url,
              creditText: a.source || 'ESPN',
            },
        breadcrumbs([
          ['Pitchside', `${SITE}/`],
          ['Stories', `${SITE}/search.html`],
          [a.title, canonical],
        ]),
      ],
    },
  });

  document.getElementById('article-header').innerHTML = `
    <div class="article-kicker">
      <span class="badge badge-cat">${esc(categoryLabel(a.category))}</span>
      ${a.competition ? `<span class="badge badge-soft">${esc(a.competition)}</span>` : ''}
      ${a.sample ? '<span class="badge badge-grey">Demo</span>' : ''}
    </div>
    <h1 class="article-title">${esc(a.title)}</h1>
    <p class="article-standfirst">${esc(a.excerpt)}</p>
    <div class="article-byline">
      <span>${esc(a.author || 'Pitchside')}</span>
      <span>${esc(new Date(a.publishedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }))}</span>
      <span>${a.readMinutes ? `${a.readMinutes} min read` : esc(a.source || 'Pitchside')}</span>
    </div>`;

  const photoKey = photoForArticle(a);
  document.getElementById('article-hero').innerHTML = `
    <div class="cover ${esc(a.cover || 'cover-1')}"></div>
    ${photoImg(photoKey, { cls: 'photo', sizes: '(min-width: 900px) 760px, 96vw' })}
    <span class="hero-credit">Picture: ${photoCreditHtml(photoKey)}</span>`;

  const caption = document.getElementById('article-caption');
  if (caption && PHOTOS[photoKey]) {
    caption.innerHTML = `<span class="photo-cap">${esc(PHOTOS[photoKey].caption)}</span><span class="photo-credit">${photoCreditHtml(photoKey)}</span>`;
  }

  const paras = a.body || [];
  const bodyHtml = paras
    .map((p, i) => {
      const para = `<p>${esc(p)}</p>`;
      if (i === 2 && paras.length >= 4) {
        return `${para}<blockquote class="pull">${esc(firstSentence(p))}</blockquote>`;
      }
      return para;
    })
    .join('');

  // a headline from the wire carries a standfirst and a link, not the article:
  // the words belong to ESPN, so the reader is sent to ESPN to read them
  const wireHtml = a.url
    ? `<p><a class="btn" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Read the full story on ${esc(
        a.source || 'ESPN'
      )} &rarr;</a></p>
       <p class="panel-note">Pitchside carries the headline and the opening line and sends you to ${esc(
         a.source || 'ESPN'
       )} for the full report. The words and the pictures are ${esc(a.source || 'ESPN')}'s, not ours.</p>`
    : '';
  document.getElementById('article-body').innerHTML = bodyHtml || wireHtml;

  document.getElementById('article-tags').innerHTML = (a.tags || [])
    .map((t) => `<a class="chip" href="search.html?q=${encodeURIComponent(t)}">${esc(t)}</a>`)
    .join('');

  document.querySelector('[data-reading-time]').textContent = a.readMinutes ? `${a.readMinutes} min read` : `On ${a.source || 'Pitchside'}`;
  document.querySelector('[data-published]').textContent = `Published ${timeAgo(a.publishedAt)}`;

  const related = all
    .filter((x) => x.id !== a.id)
    .sort((x, y) => {
      const score = (z) => (z.competition === a.competition ? 2 : 0) + (z.category === a.category ? 1 : 0);
      return score(y) - score(x);
    })
    .slice(0, 2);
  document.getElementById('related').innerHTML = related.map((x, i) => articleCardHtml(x, { reveal: true, index: i + 2 })).join('');
  mountReveal();
  mountProgress();
}

async function main() {
  await boot();
  const data = await content('news').catch(() => ({ articles: [] }));
  const all = data.articles || [];
  const a = all.find((x) => x.id === id);

  if (!a) {
    document.getElementById('article-header').innerHTML = `<div class="page-head"><span class="page-kicker">Story</span>
      <h1 class="page-title">Not found</h1><p class="page-dek">No story with that id. Try the <a class="link-more" href="search.html">archive</a>.</p></div>`;
    return;
  }
  render(a, all);
}

main();
