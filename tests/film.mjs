// Usage: node tests/film.mjs <page> <out.mp4|dir> <seconds> '<js to run first>' [w h]
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , page, dir, secs, js, w = 960, h = 540] = process.argv;
const types = { js: 'text/javascript', html: 'text/html', css: 'text/css' };
const srv = createServer(async (q, r) => { try { const f = q.url.split('?')[0]; r.setHeader('content-type', types[f.split('.').pop()] || 'application/octet-stream'); r.end(await readFile('.' + f)); } catch { r.statusCode = 404; r.end(); } }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', (e) => console.log('ERR', e.message, e.stack?.split('\n')[1]));
p.on('console', (m) => m.type() === 'error' && console.log('CON', m.text().slice(0, 900)));
await p.goto(`http://localhost:${srv.address().port}/tests/${page}.html`);
await p.waitForFunction('window.ready');
await p.evaluate(js);
await mkdir(dir, { recursive: true });
const every = +(process.env.EVERY || 1); // draw one frame in every n
for (let f = 0; f < secs * 30; f += every) {
  const s = await p.evaluate((n) => { const s = window.step(n); return [s, document.querySelector('canvas').toDataURL('image/jpeg', 0.9)]; }, every);
  await writeFile(`${dir}/${String(f / every).padStart(5, '0')}.jpg`, Buffer.from(s[1].split(',')[1], 'base64'));
  if (process.env.V && (f / every) % 1 === 0) console.log(s[0]);
}
await b.close(); srv.close();
