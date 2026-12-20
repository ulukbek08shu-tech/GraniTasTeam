// Рендер всех вариантов в PNG: node render.js
const { chromium } = require('playwright');
const path = require('path');
const IDS = ['k-stolu', 'na-uzhin', 'na-meropriyatie'];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 2000 }, deviceScaleFactor: 1 });
  const only = process.argv[2];
  for (const id of IDS) for (const f of ['sq', 'st']) {
    const key = `${id}-${f}`; if (only && !key.startsWith(only)) continue;
    await p.goto('file://' + path.join(__dirname, 'index.html') + '?only=' + key);
    await p.waitForSelector('body[data-ready="1"]'); await p.waitForTimeout(400);
    const name = `krylyshki-${id}-${f === 'sq' ? '1080x1080' : '1080x1920'}.png`;
    await p.locator('#' + key).screenshot({ path: path.join(__dirname, name) });
    console.log(name);
  }
  await b.close();
})();
