// Usage: node tests/shot.mjs <url path> <out.png> [w] [h]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , path, out, w = 1900, h = 2000] = process.argv;
const types = { js: 'text/javascript', html: 'text/html', css: 'text/css' };
const srv = createServer(async (q, r) => {
  try {
    const f = q.url.split('?')[0];
    const b = await readFile('.' + f);
    r.setHeader('content-type', types[f.split('.').pop()] || 'application/octet-stream');
    r.end(b);
  } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', (e) => console.log('ERR', e.message, e.stack?.split('\n')[1]));
p.on('console', (m) => (m.type() === 'error' || process.env.V) && console.log('CON', m.text().slice(0, 900)));
await p.goto(`http://localhost:${srv.address().port}${path}`);
await p.waitForTimeout(+(process.env.W || 600));
await p.screenshot({ path: out });
await b.close(); srv.close();
