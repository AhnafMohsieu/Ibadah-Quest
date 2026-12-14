'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf'
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.normalize(path.join(ROOT, rel));
      if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function run() {
  let chromium;
  try {
    ({ chromium } = require('playwright'));
  } catch (e) {
    console.error('Playwright is not installed. Install it to run browser layout tests.');
    process.exit(1);
  }

  const { server, baseUrl } = await startStaticServer();
  const browser = await chromium.launch({ headless: true });
  const pageErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#introOverlay.visible', { timeout: 10000 });

    // 1. First-open welcome screen & language switch
    const introOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(introOverflow, false, 'Intro overlay must not overflow horizontally at 390px');

    await page.click('.intro-lang-btn[data-lang="ar"]');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('dir')), 'rtl');
    await page.click('.intro-lang-btn[data-lang="en"]');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('dir')), 'ltr');

    // 1b. Open Sign In from Welcome, verify Google button & language switch, then go Back to Welcome
    await page.click('.intro-restore-link');
    await page.waitForSelector('#cloudAuthGoogleBtn', { timeout: 5000 });
    await page.click('#authOverlay .intro-lang-btn[data-lang="bn"]');
    assert.equal(await page.evaluate(() => document.getElementById('cloudAuthGoogleBtn').textContent.includes('Google')), true);
    await page.click('#authOverlay .intro-lang-btn[data-lang="ar"]');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('dir')), 'rtl');
    await page.click('#authOverlay .intro-lang-btn[data-lang="en"]');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('dir')), 'ltr');
    await page.goBack();
    await page.waitForSelector('#introOverlay.visible', { timeout: 5000 });

    // 2. Begin Your Quest opens Sign In first, then Quick Setup runs after Sign In
    await page.click('#introBtn');
    await page.waitForSelector('#cloudAuthGoogleBtn', { timeout: 5000 });
    await page.goBack();
    await page.waitForSelector('#introOverlay.visible', { timeout: 5000 });

    // Open Quick Setup (as triggered after Sign In) and complete it
    await page.evaluate(() => { window.iqOpenIntroSetup(); });
    await page.waitForSelector('#introSetupView:not([hidden])', { timeout: 5000 });
    await page.click('#introSetupView [data-group="script"][data-value="indopak"]');
    await page.selectOption('#introCitySelect', '1');
    await page.click('#introSetupView [data-group="calc"][data-value="1"]');
    await page.click('#introSetupView .intro-btn');

    await page.waitForSelector('#introOverlay', { state: 'hidden', timeout: 5000 });

    // Confirm unified onboarding marked complete (no duplicate onboarding popup)
    const introSeen = await page.evaluate(() => localStorage.getItem('iq_intro_seen'));
    assert.equal(introSeen, '1', 'iq_intro_seen must be persisted after Quick Setup');

    // Close auth modal if guest login prompt opens automatically
    await page.evaluate(() => {
      const auth = document.getElementById('authOverlay');
      if (auth) auth.style.display = 'none';
    });

    // 3. Check all 5 bottom navigation tabs for horizontal overflow and broken visible images
    const cats = ['ibadah', 'quests', 'worship', 'knowledge', 'profile_main'];
    for (const cat of cats) {
      await page.click(`.bnav-btn[data-cat="${cat}"]`);
      await page.waitForTimeout(150);
      const report = await page.evaluate(async () => {
        const visibleImgs = Array.from(document.querySelectorAll('img')).filter((img) => {
          const r = img.getBoundingClientRect();
          const inViewport = r.bottom > 0 && r.top < window.innerHeight;
          return r.width > 0 && r.height > 0 && (img.loading !== 'lazy' || inViewport);
        });
        await Promise.all(visibleImgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((resolve) => {
            const t = setTimeout(resolve, 1500);
            img.addEventListener('load', () => { clearTimeout(t); resolve(); }, { once: true });
            img.addEventListener('error', () => { clearTimeout(t); resolve(); }, { once: true });
          });
        }));
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const brokenImgs = visibleImgs
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.getAttribute('src'));
        return { overflow, brokenImgs };
      });
      assert.equal(report.overflow, false, `Tab "${cat}" must not overflow horizontally at 390px`);
      assert.deepEqual(report.brokenImgs, [], `Tab "${cat}" has broken images: ${report.brokenImgs.join(', ')}`);
    }

    // 3b. Verify resetting profile data returns user to Welcome page (#introOverlay)
    await page.evaluate(() => { window.App.resetAll(true); });
    await page.waitForSelector('#introOverlay.visible', { timeout: 5000 });
    const authVisibleAfterReset = await page.evaluate(() => {
      const auth = document.getElementById('authOverlay');
      return !!auth && getComputedStyle(auth).display !== 'none';
    });
    assert.equal(authVisibleAfterReset, false, 'Resetting profile must show Welcome page, not Sign In modal');

    // 3c. Verify reloading while signed out (even with iq_intro_seen=1) still shows Welcome page first
    await page.evaluate(() => { localStorage.setItem('iq_intro_seen', '1'); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#introOverlay.visible', { timeout: 5000 });
    const authVisibleOnReload = await page.evaluate(() => {
      const auth = document.getElementById('authOverlay');
      return !!auth && getComputedStyle(auth).display !== 'none';
    });
    assert.equal(authVisibleOnReload, false, 'Reloading while signed out must show Welcome page first, not Sign In modal');

    assert.deepEqual(pageErrors, [], `Uncaught page errors: ${pageErrors.join(' | ')}`);

    // 4. Desktop viewport (1280x800) welcome screen check
    const dctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dpage = await dctx.newPage();
    dpage.on('pageerror', (err) => pageErrors.push(err.message));
    await dpage.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    await dpage.waitForSelector('#introOverlay.visible', { timeout: 10000 });
    const deskOverflow = await dpage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(deskOverflow, false, 'Desktop welcome screen must not overflow horizontally at 1280px');
    assert.deepEqual(pageErrors, [], `Uncaught desktop page errors: ${pageErrors.join(' | ')}`);
    await dctx.close();

    console.log('OK — Playwright browser layout smoke passed across mobile (welcome, Quick Setup, 5 tabs) and desktop welcome.');
  } finally {
    await browser.close();
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close();
  }
}

run().catch((err) => {
  console.error('Browser smoke test FAILED:', err);
  process.exit(1);
});
