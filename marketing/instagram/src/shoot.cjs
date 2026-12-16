const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
 await p.goto('file://' + __dirname + '/posts.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
 for (let i = 1; i <= 6; i++) await p.locator('#p' + i).screenshot({ path: `../post-${i}.png` });
 await b.close(); })();
