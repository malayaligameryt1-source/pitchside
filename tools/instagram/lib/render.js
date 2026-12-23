'use strict';

/**
 * Photographing a card.
 *
 * The cards are HTML because the paper is CSS, so the honest way to make the
 * image is to put the page in a real browser at 1080px wide and take the
 * picture. Chrome writes JPEG directly, which is the only format Instagram
 * accepts.
 *
 * No browser is bundled: it uses the Chrome already on the machine (this box,
 * or the one GitHub gives the runner). CHROME_PATH overrides the search.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer-core');

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/google/chrome/chrome',
].filter(Boolean);

function findChrome() {
  for (const p of CANDIDATES) {
    try {
      if (fs.existsSync(p)) return p;
    } catch (e) {
      /* keep looking */
    }
  }
  throw new Error(
    'No Chrome found. Set CHROME_PATH to a Chrome or Chromium binary, e.g. CHROME_PATH=/usr/bin/google-chrome'
  );
}

let browserPromise = null;

function browser() {
  if (!browserPromise) {
    browserPromise = puppeteer.launch({
      executablePath: findChrome(),
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
        '--font-render-hinting=none',
        '--allow-file-access-from-files',
      ],
    });
  }
  return browserPromise;
}

async function close() {
  if (!browserPromise) return;
  const b = await browserPromise.catch(() => null);
  browserPromise = null;
  if (b) await b.close().catch(() => {});
}

/**
 * Render one card to a JPEG.
 * @returns {Promise<{file: string, bytes: number}>}
 */
async function renderToJpeg(card, outFile) {
  const b = await browser();
  const page = await b.newPage();
  try {
    await page.setViewport({
      width: card.size.width,
      height: card.size.height,
      deviceScaleFactor: 1,
    });

    // The page is written beside the fonts so the @font-face paths resolve,
    // then loaded as a file: setContent() would leave them relative to nothing.
    const dir = path.join(__dirname, '..', '.tmp');
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, `${card.slug || 'card'}.html`);
    fs.writeFileSync(tmp, card.html);

    await page.goto('file://' + tmp, { waitUntil: 'load' });
    await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()));
    // one frame of grace so the last font swap is painted before the shutter
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    await page.screenshot({
      path: outFile,
      type: 'jpeg',
      quality: 92,
      clip: { x: 0, y: 0, width: card.size.width, height: card.size.height },
      captureBeyondViewport: false,
    });
    fs.unlinkSync(tmp);
    return { file: outFile, bytes: fs.statSync(outFile).size };
  } finally {
    await page.close().catch(() => {});
  }
}

module.exports = { renderToJpeg, close, findChrome, tmpRoot: os.tmpdir() };
