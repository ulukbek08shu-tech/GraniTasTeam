// Рендер: node render.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1254, height: 1254 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(__dirname, 'index.html'));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.locator('#ad').screenshot({ path: path.join(__dirname, 'chikeny-ny-1kg-3500.png') });
  await p.locator('#ad').screenshot({ path: path.join(__dirname, 'chikeny-ny-1kg-3500.jpg'), type: 'jpeg', quality: 93 });
  await b.close(); console.log('готово');
})();
