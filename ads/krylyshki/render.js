// Рендер объявлений в PNG: node render.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const url = 'file://' + path.join(__dirname, 'index.html');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2400, height: 2100 }, deviceScaleFactor: 1 });
  await p.goto(url);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  await p.locator('#post').screenshot({ path: path.join(__dirname, 'krylyshki-post-1080x1350.png') });
  await p.locator('#story').screenshot({ path: path.join(__dirname, 'krylyshki-story-1080x1920.png') });
  await b.close();
  console.log('готово');
})();
