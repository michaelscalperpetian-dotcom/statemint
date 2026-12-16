const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const r = process.argv[2], dir = process.argv[3]; fs.mkdirSync(dir, { recursive: true });
 const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
 await p.goto('file://' + __dirname + '/reel.html?r=' + r); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
 const D = await p.evaluate(() => window.DURATION), fps = 30;
 for (let i = 0; i < D * fps; i++) { await p.evaluate(t => seek(t), i / fps);
   await p.screenshot({ path: `${dir}/f${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 }); }
 await b.close(); })();
