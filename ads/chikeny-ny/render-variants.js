// Рендер вариантов: node render-variants.js
const { chromium } = require('playwright');
const path = require('path');
const IDS = ['k-novogodnemu-stolu', 'na-toi-i-meropriyatiya'];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1254, height: 1254 }, deviceScaleFactor: 1 });
  for (const id of IDS) {
    await p.goto('file://' + path.join(__dirname, 'variants.html') + '?only=' + id);
    await p.waitForSelector('body[data-ready="1"]'); await p.waitForTimeout(300);
    await p.locator('#' + id).screenshot({ path: path.join(__dirname, `chikeny-${id}.jpg`), type: 'jpeg', quality: 93 });
    console.log(`chikeny-${id}.jpg`);
  }
  await b.close();
})();
