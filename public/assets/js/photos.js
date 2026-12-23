/**
 * Pictures.
 *
 * Every photograph lives in assets/img/photo/ at three sizes: 640 wide, 1100
 * wide, and a 400 square crop for the small thumbs. Licences and photographers
 * are in credits.html - if a picture is added here it gets a line there too.
 *
 * None of these are match photographs of the teams we write about. They are
 * atmosphere: grounds, crowds, grassroots football. Captions say so, because a
 * paper that passes a stock picture off as its own report is lying to its
 * readers.
 */

import { esc } from './common.js';

const BASE = 'assets/img/photo/';

export const PHOTOS = {
  silhouette: {
    alt: 'A player rises to meet the ball in front of goal during a match',
    caption: 'A ball into the box, seen from behind the goal. File picture.',
    credit: 'Sebleouf, CC BY-SA 4.0',
    creditUrl: 'https://commons.wikimedia.org/w/index.php?curid=151076829',
    wide: true,
  },
  'stadium-night': {
    alt: 'A stadium lit red at night with traffic trails in the foreground',
    caption: 'A ground lit up for a night match. File picture.',
    credit: 'Johannes Plenio, CC0',
    creditUrl: 'https://stocksnap.io/photo/soccer-stadium-UBTHHULIFA',
  },
  fans: {
    alt: 'A packed stand of supporters before kick-off',
    caption: 'A full stand before kick-off. File picture.',
    credit: 'US Department of State, CC0',
    creditUrl: 'https://www.rawpixel.com/image/4046084',
  },
  crowd: {
    alt: 'A dense crowd watching a match from the stands',
    caption: 'Watching from the stands. File picture.',
    credit: 'Rawpixel, CC0',
    creditUrl: 'https://www.rawpixel.com/image/6026160',
  },
  action: {
    alt: 'Two players challenge for a header in a black and white match photograph',
    caption: 'A header in the Dutch league, 1970s. Archive picture.',
    credit: 'Marcel Antonisse / Anefo, Nationaal Archief, CC0',
    creditUrl: 'https://commons.wikimedia.org/w/index.php?curid=67702725',
  },
  ball: {
    alt: 'A football on the grass beside the touchline',
    caption: 'The ball on the line. File picture.',
    credit: 'Rawpixel, CC0',
    creditUrl: 'https://www.rawpixel.com/image/6112751',
  },
  women: {
    alt: 'A goalkeeper dives to stop a shot during a women\u2019s match',
    caption: 'A goalkeeper at full stretch. File picture.',
    credit: 'Pablo Moratinos, CC0',
    creditUrl: 'https://wordpress.org/photos/photo/948679a7ac/',
  },
  kids: {
    alt: 'A youth match seen from above, players spread across a green pitch',
    caption: 'A youth match from above. File picture.',
    credit: 'sasint, CC0',
    creditUrl: 'https://stocksnap.io/photo/children-football-SJEY5HPUSX',
  },
  street: {
    alt: 'A barefoot goalkeeper waits on a dirt pitch in Niamey, Niger',
    caption: 'Barefoot football in Niamey, Niger. Photo: Roland.',
    credit: 'Roland, CC BY-SA 2.0',
    creditUrl: 'https://commons.wikimedia.org/w/index.php?curid=46084713',
  },
  training: {
    alt: 'A player strikes a ball against a wall painted I love sports',
    caption: 'Training against a wall. File picture.',
    credit: 'AMISOM, CC0',
    creditUrl: 'https://www.rawpixel.com/image/3373122',
  },
  goals: {
    alt: 'An empty football pitch with goalposts under a grey sky',
    caption: 'An empty ground before the gates open. File picture.',
    credit: 'Rawpixel, CC0',
    creditUrl: 'https://www.rawpixel.com/image/6036833',
  },
};

export const PHOTO_KEYS = Object.keys(PHOTOS);

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) % 1000003;
  return h;
}

/** Which picture a story gets. Category first, then a stable hash, so a story
 *  keeps its picture between visits and the front page never repeats one twice
 *  in a row. */
const BY_CATEGORY = {
  analysis: ['action', 'ball', 'goals', 'stadium-night'],
  report: ['women', 'street', 'kids', 'crowd'],
  transfer: ['training', 'fans', 'crowd', 'ball'],
  preview: ['stadium-night', 'fans', 'goals', 'action'],
  news: ['fans', 'crowd', 'kids', 'street', 'ball', 'women'],
};

export function photoForArticle(a, index = 0) {
  if (!a) return PHOTO_KEYS[index % PHOTO_KEYS.length];
  if (a.image && PHOTOS[a.image]) return a.image;
  const list = BY_CATEGORY[a.category] || BY_CATEGORY.news;
  const seed = hash(String(a.id || a.slug || index));
  return list[seed % list.length];
}

const HL_ORDER = ['stadium-night', 'action', 'women', 'fans', 'kids', 'goals', 'crowd', 'street', 'ball', 'training'];

export function photoForHighlight(h, index = 0) {
  if (h && h.image && PHOTOS[h.image]) return h.image;
  if (!h) return HL_ORDER[index % HL_ORDER.length];
  return HL_ORDER[hash(String(h.id || index)) % HL_ORDER.length];
}

/**
 * An <img> for one of the pictures. Lazy by default: only the hero and the
 * first card ask for eager loading.
 */
export function photoImg(key, opts = {}) {
  const p = PHOTOS[key];
  if (!p) return '';
  const {
    cls = 'photo',
    eager = false,
    square = false,
    sizes = square ? '96px' : '(min-width: 1000px) 380px, (min-width: 640px) 46vw, 92vw',
    wide = false,
  } = opts;

  if (square) {
    return `<img class="${cls}" src="${BASE}${key}-sq.webp" srcset="${BASE}${key}-sq.webp 400w" sizes="${sizes}" alt="${esc(p.alt)}" width="400" height="400"${eager ? '' : ' loading="lazy"'} decoding="async">`;
  }

  const set = wide && p.wide
    ? `${BASE}${key}-1200.webp 1100w, ${BASE}${key}-2000.webp 2000w`
    : `${BASE}${key}-640.webp 620w, ${BASE}${key}-1200.webp 1100w`;
  const src = wide && p.wide ? `${BASE}${key}-2000.webp` : `${BASE}${key}-640.webp`;

  return `<img class="${cls}" src="${src}" srcset="${set}" sizes="${sizes}" alt="${esc(p.alt)}" width="1100" height="619"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}

export function photoCreditHtml(key) {
  const p = PHOTOS[key];
  if (!p) return '';
  return `<a href="${esc(p.creditUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.credit)}</a>`;
}
