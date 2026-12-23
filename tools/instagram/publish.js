'use strict';

/**
 * Publishes queued cards to Instagram.
 *
 *   node tools/instagram/publish.js --check     what the token can see, and how much quota is left
 *   node tools/instagram/publish.js --dry-run   print what would go out, post nothing
 *   node tools/instagram/publish.js             post the queue
 *
 * It needs two things from the environment and nothing else:
 *   IG_USER_ID       the Instagram professional account's user ID
 *   IG_ACCESS_TOKEN  a long-lived Instagram User access token (60 days)
 *
 * Neither is ever written to a file in this repository. The workflow reads them
 * from repository secrets.
 *
 * How a post goes out, per Meta's Content Publishing API:
 *   1. POST /<IG_ID>/media with image_url + caption  -> a media container
 *   2. poll GET /<CONTAINER>?fields=status_code      -> FINISHED
 *   3. POST /<IG_ID>/media_publish with creation_id  -> the published post
 * Instagram fetches the image itself, so the URL must be publicly readable at
 * that moment. That is why the workflow waits for Pages before publishing.
 */

const fs = require('fs');
const path = require('path');
const { SITE_URL } = require('./lib/identity');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'social');
const HOST = 'https://graph.instagram.com';
const VERSION = process.env.IG_API_VERSION || 'v27.0';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const MAX_POSTS = Number(opt('max', 3));
const CHECK_ONLY = flag('check');
const DRY = flag('dry-run');
const USER_ID = process.env.IG_USER_ID;
const TOKEN = process.env.IG_ACCESS_TOKEN;

const log = (...parts) => console.log('[publish]', ...parts);

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

async function graph(pathname, { method = 'GET', params = {} } = {}) {
  const url = new URL(`${HOST}/${VERSION}/${pathname.replace(/^\//, '')}`);
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null) body.set(k, String(v));
  body.set('access_token', TOKEN);
  let res;
  if (method === 'GET') {
    for (const [k, v] of body) url.searchParams.set(k, v);
    res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  } else {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(60000),
    });
  }
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    json = { raw: text };
  }
  if (!res.ok || (json && json.error)) {
    const detail = json && json.error ? `${json.error.message} (code ${json.error.code})` : text.slice(0, 300);
    throw new Error(`${method} ${pathname} failed: ${res.status} ${detail}`);
  }
  return json;
}

/** Instagram cURLs the image itself: prove it is readable before asking. */
async function checkImage(url) {
  const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20000) });
  const type = res.headers.get('content-type') || '';
  if (!res.ok) throw new Error(`image not public yet: ${url} answered ${res.status}`);
  if (!/jpe?g/i.test(type)) throw new Error(`image is ${type || 'unknown'}, Instagram only takes JPEG: ${url}`);
  return true;
}

async function quota() {
  const data = await graph(`${USER_ID}/content_publishing_limit`, { params: { fields: 'quota_usage,config' } });
  const entry = (data.data && data.data[0]) || {};
  return Number(entry.quota_usage || 0);
}

async function publishOne(item) {
  await checkImage(item.imageUrl || `${SITE_URL}/${item.image.replace(/^docs\//, '')}`);

  const container = await graph(`${USER_ID}/media`, {
    method: 'POST',
    params: {
      image_url: item.imageUrl || `${SITE_URL}/${item.image.replace(/^docs\//, '')}`,
      caption: item.caption,
      alt_text: (item.alt || '').slice(0, 1000),
    },
  });
  log(`container ${container.id} created for ${item.key}`);

  let status = 'IN_PROGRESS';
  for (let i = 0; i < 20 && status !== 'FINISHED'; i += 1) {
    await new Promise((r) => setTimeout(r, 3000));
    const s = await graph(container.id, { params: { fields: 'status_code,status' } });
    status = s.status_code || 'IN_PROGRESS';
    if (status === 'ERROR' || status === 'EXPIRED') throw new Error(`container ${container.id}: ${s.status || status}`);
  }
  if (status !== 'FINISHED') throw new Error(`container ${container.id} never finished (last: ${status})`);

  const published = await graph(`${USER_ID}/media_publish`, {
    method: 'POST',
    params: { creation_id: container.id },
  });

  let permalink = null;
  try {
    const media = await graph(published.id, { params: { fields: 'permalink' } });
    permalink = media.permalink || null;
  } catch (e) {
    /* the post is out either way; a missing permalink is not a failure */
  }
  return { mediaId: published.id, permalink };
}

async function main() {
  if (!TOKEN || !USER_ID) {
    log('IG_USER_ID and IG_ACCESS_TOKEN are not set. Nothing to do.');
    log('See tools/instagram/README.md for the five steps that create them.');
    process.exit(0);
  }

  if (CHECK_ONLY) {
    const me = await graph('me', { params: { fields: 'user_id,username,account_type,followers_count,media_count' } });
    const used = await quota();
    log(`account: @${me.username} (${me.account_type}), ${me.followers_count} followers`);
    log(`user id: ${me.user_id}`);
    log(`posts in the last 24h: ${used} of 100`);
    return;
  }

  const publishedFile = path.join(OUT, 'published.json');
  const published = readJson(publishedFile, []);
  const done = new Set(published.map((p) => p.key));

  const queueDir = path.join(OUT, 'queue');
  const days = fs.existsSync(queueDir)
    ? fs
        .readdirSync(queueDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
    : [];

  const pending = [];
  for (const day of days) {
    const file = readJson(path.join(queueDir, day), { items: [] });
    for (const item of file.items || []) {
      if (item.status === 'published' || done.has(item.key)) continue;
      pending.push({ day, file, item });
    }
  }

  if (!pending.length) {
    log('nothing queued');
    return;
  }

  let used = await quota();
  log(`quota: ${used} of 100 posts used in the last 24h`);

  let failures = 0;
  let posted = 0;
  for (const entry of pending) {
    if (posted >= MAX_POSTS) break;
    if (used >= 90) {
      log('stopping: 90 of 100 posts already used in the last 24 hours');
      break;
    }
    const { item, file } = entry;
    if (DRY) {
      log(`would post ${item.key}`);
      log(`  image: ${item.imageUrl || `${SITE_URL}/${item.image.replace(/^docs\//, '')}`}`);
      log(`  caption: ${item.caption.split('\n')[0]}`);
      posted += 1;
      continue;
    }
    try {
      const result = await publishOne(item);
      item.status = 'published';
      item.publishedAt = new Date().toISOString();
      item.mediaId = result.mediaId;
      item.permalink = result.permalink;
      const queueDoc = readJson(file, { items: [] });
      const at = (queueDoc.items || []).findIndex((i) => i.key === item.key);
      if (at >= 0) queueDoc.items[at] = item;
      writeJson(file, queueDoc);

      published.push({
        key: item.key,
        type: item.type,
        mediaId: result.mediaId,
        permalink: result.permalink,
        at: item.publishedAt,
      });
      writeJson(publishedFile, published);

      posted += 1;
      used += 1;
      log(`published ${item.key} -> ${result.permalink || result.mediaId}`);
    } catch (error) {
      failures += 1;
      log(`failed ${item.key}: ${error.message}`);
    }
  }

  log(`done: ${posted} posted, ${failures} failed`);
  if (failures) process.exit(1);
}

main().catch((error) => {
  console.error('[publish] failed:', error.message);
  process.exit(1);
});
