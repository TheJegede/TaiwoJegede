/* Retakes the stills the homepage shows while the 3D desk loads. Needs Playwright and the local server from the README. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=default', '--enable-gpu', '--ignore-gpu-blocklist'] });
  // The tall size sets the 110.13vw offset in studio.css: the middle of its view is 429.5px down a 390px wide screen.
  for (const [name, width, height, deviceScaleFactor] of [['wide', 2100, 900, 1], ['tall', 390, 1080, 2]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    await page.goto('http://127.0.0.1:8080/');
    await page.waitForSelector('.live', { timeout: 60000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    const shot = await page.screenshot({ style: 'body * { visibility: hidden } #world-canvas { visibility: visible }' });
    const webp = await page.evaluate(async (png) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      canvas.getContext('2d').drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', .82).split(',')[1];
    }, shot.toString('base64'));
    fs.writeFileSync(path.join(__dirname, `../media/desk-${name}.webp`), Buffer.from(webp, 'base64'));
  }
  await browser.close();
})();
