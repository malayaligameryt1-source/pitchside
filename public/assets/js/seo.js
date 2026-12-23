/**
 * Per-page search metadata.
 *
 * The static shell (tools/build-pages.js) carries the site-wide tags: title,
 * description, canonical, the share card and the site graph. Only the browser
 * knows which story, match or club a URL is showing, so those three pages set
 * their own title, description, canonical, share image and structured data
 * here, once the data has arrived.
 *
 * Google runs JavaScript before it indexes a page, so what it sees is what a
 * reader sees. Everything here is honest about where the words came from: a
 * story that links out to ESPN is described as a page about that story, not
 * marked up as our own article.
 */

export const SITE = 'https://malayaligameryt1-source.github.io/pitchside';
export const SHARE_IMAGE = `${SITE}/assets/img/share-1200x630.png`;
const SHARE_ALT = 'Pitchside: a printed football paper on a screen, with live scores and league tables';

function ensure(selector, make) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = make();
    document.head.appendChild(el);
  }
  return el;
}

function meta(selector, key, kind, value) {
  const el = ensure(selector, () => {
    const m = document.createElement('meta');
    m.setAttribute(kind, key);
    return m;
  });
  el.setAttribute('content', value);
}

function nameMeta(key, value) {
  meta(`meta[name="${key}"]`, key, 'name', value);
}

function propMeta(key, value) {
  meta(`meta[property="${key}"]`, key, 'property', value);
}

/** The absolute URL of the page, including its query string. */
export function pageUrl(params) {
  const qs = new URLSearchParams(params).toString();
  return `${SITE}/${location.pathname.split('/').pop() || 'index.html'}${qs ? `?${qs}` : ''}`;
}

/**
 * @param {object} opts
 * @param {string} [opts.title]        document title, brand included
 * @param {string} [opts.description]  the one-line summary a search result shows
 * @param {string} [opts.canonical]    absolute URL of this exact page
 * @param {string} [opts.image]        absolute URL of the share image
 * @param {string} [opts.type]         og:type, website or article
 * @param {object} [opts.jsonLd]       structured data for this page only
 */
export function setPageSeo({ title, description, canonical, image, type, jsonLd } = {}) {
  if (title) {
    document.title = title;
    propMeta('og:title', title);
    nameMeta('twitter:title', title);
  }
  if (description) {
    nameMeta('description', description);
    propMeta('og:description', description);
    nameMeta('twitter:description', description);
  }
  if (canonical) {
    const link = ensure('link[rel="canonical"]', () => {
      const l = document.createElement('link');
      l.rel = 'canonical';
      return l;
    });
    link.setAttribute('href', canonical);
    propMeta('og:url', canonical);
  }
  if (image) {
    propMeta('og:image', image);
    nameMeta('twitter:image', image);
    const alt = ensure('meta[property="og:image:alt"]', () => {
      const m = document.createElement('meta');
      m.setAttribute('property', 'og:image:alt');
      return m;
    });
    alt.setAttribute('content', SHARE_ALT);
  }
  if (type) propMeta('og:type', type);

  if (jsonLd) {
    const script = ensure('script#page-jsonld', () => {
      const s = document.createElement('script');
      s.type = 'application/ld+json';
      s.id = 'page-jsonld';
      return s;
    });
    script.textContent = JSON.stringify(jsonLd);
  }
}

/** Breadcrumbs: the trail Google shows under a result instead of the URL. */
export function breadcrumbs(trail) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, url], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: url,
    })),
  };
}
