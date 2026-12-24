const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
 await p.goto('file://' + __dirname + '/posts-9-16.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
 for (let i = 9; i <= 16; i++) await p.locator('#p' + i).screenshot({ path: `${__dirname}/../post-${i}.png` });
 // report anything that spills past a post or into its footer
 console.log(await p.evaluate(() => [...document.querySelectorAll('.post')].map(s => { const top = s.getBoundingClientRect().top, f = s.querySelector('.foot');
  const low = Math.max(...[...s.children].filter(c => c !== f).map(c => c.getBoundingClientRect().bottom - top));
  return `${s.id}: content ends ${Math.round(low)}, footer starts ${Math.round(f.getBoundingClientRect().top - top)}, width ${s.scrollWidth}`; }).join('\n')));
 await b.close(); })();
