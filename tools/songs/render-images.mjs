// Renders the front-page images from the real app (a dev tool, not part of the build):
//   public/songs/thumbs/<code>.jpg   one per curated song
//   public/img/hero.jpg              big hero shot
//   public/img/gardeners/<id>.jpg    picker portraits of the 10 gardeners
// Needs the dev server on port 5179 (npx vite --port 5179) and playwright-core with a Chromium:
//   CHROME=/path/to/chrome node tools/songs/render-images.mjs [thumbs|hero|gardeners]
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:5179/';
const songs = JSON.parse(readFileSync('public/songs/curated.json', 'utf8'));
const only = process.argv[2];
mkdirSync('public/songs/thumbs', { recursive: true });
mkdirSync('public/img/gardeners', { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
await ctx.addInitScript(() =>
  localStorage.setItem('soundgarden.tutor.v1', JSON.stringify({ seen: [], tourStep: 9, tourDone: true, hushed: true }))
);

async function scene(url, w, h) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: w, height: h });
  await page.goto(BASE + url);
  await page.waitForFunction(() => window.sg && document.querySelector('.loading').style.display === 'none', null, { timeout: 120000 });
  await page.addStyleTag({ content: '.lil-gui{display:none!important}' });
  return page;
}

if (!only || only === 'thumbs' || only === 'hero') {
  for (const [i, s] of songs.entries()) {
    const hero = i === 2; // Firefly Parade doubles as the hero shot
    if (only === 'hero' && !hero) continue;
    const page = await scene(`play.html?dev&shot&s=${s.share_code}`, hero ? 1440 : 960, hero ? 900 : 600);
    await page.evaluate(() => window.sg.audio.play());
    await page.waitForTimeout(9000);
    if (only !== 'hero') await page.screenshot({ path: `public/songs/thumbs/${s.share_code}.jpg`, type: 'jpeg', quality: 78 });
    if (hero) await page.screenshot({ path: 'public/img/hero.jpg', type: 'jpeg', quality: 82 });
    console.log('rendered', s.share_code);
    await page.close();
  }
}

if (!only || only === 'gardeners') {
  const page = await scene('play.html?dev&shot', 900, 700);
  await page.evaluate(() => window.Alpine.store('sg').openPicker());
  await page.waitForFunction(() => window.sg.picker.ready, null, { timeout: 120000 });
  const ids = await page.evaluate(() => window.Alpine.store('sg').gardeners.map((g) => g.id));
  for (const [i, id] of ids.entries()) {
    await page.evaluate((i) => window.sg.picker.select(i), i);
    await page.waitForTimeout(6000); // let the arc settle (slow in software rendering)
    await page.screenshot({ path: `public/img/gardeners/${id}.jpg`, type: 'jpeg', quality: 82, clip: { x: 270, y: 90, width: 360, height: 400 } });
    console.log('rendered', id);
  }
  await page.close();
}
await browser.close();
