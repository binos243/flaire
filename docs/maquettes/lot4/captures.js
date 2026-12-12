// Captures des maquettes du lot 4 : `cd app && node ../docs/maquettes/lot4/captures.js`
// (Playwright, chromium sans options, 390 x 844, échelle 1). Affiche aussi les zones tactiles sous 44 px.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const dir = __dirname;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  fs.mkdirSync(path.join(dir, 'captures'), { recursive: true });
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.html'))) {
    await p.goto('file://' + path.join(dir, f));
    await p.screenshot({ path: path.join(dir, 'captures', f.replace('.html', '.png')) });
    const r = await p.evaluate(() => ({
      petits: [...document.querySelectorAll('button')].filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.textContent.trim().slice(0, 20)),
      debordement: document.documentElement.scrollWidth > 390,
      texteVisible: document.body.innerText.includes('!'),
    }));
    console.log(f, JSON.stringify(r));
  }
  await b.close();
})();
