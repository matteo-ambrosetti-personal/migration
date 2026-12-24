// Plays the finished build from egg to ending with tests/bot.js.
// Usage: node tests/play.mjs <bird> [first stage] [last stage] [shots dir] [seconds between shots]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , bird, from = 'egg', to = 'end', dir = '', gap = 0] = process.argv;
const html = await readFile('dist/index.html'), srv = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(html); }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +(process.env.W || 960), height: +(process.env.H || 540) } });
let errors = 0;
p.on('pageerror', (e) => { errors++; console.log('ERR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' ').slice(0, 400)); });
p.on('console', (m) => { if (m.type() === 'error') { errors++; console.log('CON', m.text().slice(0, 500)); } });
await p.goto(`http://localhost:${srv.address().port}/#manual`);
await p.waitForFunction('window.game');
await p.evaluate(await readFile('tests/bot.js', 'utf8'));
if (dir) await mkdir(dir, { recursive: true });
await p.evaluate(([bird, from]) => {
  const g = game; g.fast = g.ui.fast = true;
  g.begin(bird);
  window.bot = makeBot(g);
  const L = g.stages(), k = L.indexOf(from);
  if (k > 0) { g.save.run.stage = k; const n = +from.replace(/\D/g, '') || 0; g.save.run.powers = /^stop|^leg|home|return/.test(from) ? Math.min(4, from.startsWith('stop') ? n : /home|return/.test(from) ? 4 : n + 1) : 0; setTimeout(() => { g.ui.closePage?.(); g.enter(); }, 50); }
}, [bird, from]);
let shot = 0, last = '', t0 = Date.now();
const snap = async (name) => { if (!dir) return; await p.evaluate(() => game.draw()); await writeFile(`${dir}/${String(shot++).padStart(3, '0')}-${name}.jpg`, await p.screenshot({ type: 'jpeg', quality: 80 })); };
const max = +(process.env.MAX || 420); // seconds of play allowed for one task
let bad = 0, sinceShot = 0;
for (;;) {
  const s = await p.evaluate(() => {
    const g = game;
    if (g.ui.open) return { page: g.ui.pageEl?.querySelector('h1')?.textContent, stage: g.run };
    if (!g.mode || g.moving) return { wait: 1, stage: g.run };
    const m = g.mode, key = () => `${g.run}|${m.director?.i ?? ''}|${g.ui.last.task || ''}`.split('|').slice(0, 3).join('|');
    let n = 0;
    while (n < 60 && !g.ui.open && g.mode === m && !g.moving) { bot.step(1 / 30); n++; }
    const P = m.P;
    return { stage: g.run, key: key(), n, k: m.director?.m?.k || '', prog: m.director?.n ?? m.n, P: P && `${P.mode} ${P.x.toFixed(0)},${P.y.toFixed(1)},${P.z.toFixed(0)} e${P.energy.toFixed(0)} b${P.breath.toFixed(2)} h${P.health}`, f: g.stats?.faints, x: m.talk ? `talk ${m.talk.f.id} ${m.talk.n}/${m.talk.of} t${m.talk.t?.toFixed(2)} d${Math.hypot(m.talk.f.s.x-P.x,m.talk.f.s.z-P.z).toFixed(0)}` : (m.offer?.text || "") + (m.director?.marker?.() ? " mk " + Object.values(m.director.marker()).map((v) => +v ? v.toFixed(0) : v).join(",") : "") + " " + game.ui.q.say.textContent.slice(0, 50), bad: P && ![P.x, P.y, P.z, P.energy].every(Number.isFinite) };
  });
  if (s.bad) { console.log('NaN', JSON.stringify(s)); process.exitCode = 1; break; }
  if (s.page) { if (process.env.V) console.log('PAGE', s.page); await p.waitForTimeout(dir ? 250 : 10); await snap(`${s.stage}-page`); const over = s.page.startsWith('Seen again'); await p.evaluate(() => { const c = game.ui.pageEl; (c?.querySelector('.pick button') || c?.querySelector('.btn'))?.click(); }); if (over) { console.log(`HOME ${bird} errors ${errors}`); break; } continue; }
  if (s.wait) { await p.waitForTimeout(15); continue; }
  if (s.key !== last) { if (last) console.log(`  ok ${last}  ${(globalThis.played / 30).toFixed(0)}s faints ${s.f} ${s.P || ''}`); if (dir) await snap(s.stage + '-' + s.k); last = s.key; globalThis.played = 0; sinceShot = 0; if (process.env.STOPAT && s.stage === process.env.STOPAT) break; }
  globalThis.played += s.n; sinceShot += s.n / 30;
  if (gap > 0 && sinceShot > gap) { sinceShot = 0; await snap(s.stage + '-' + s.k); }
  if (process.env.V === '2') console.log(JSON.stringify(s));
  if (globalThis.played / 30 > (/^leg|home/.test(s.stage) ? 260 : max)) { bad++; console.log(`STUCK ${bird} ${s.key} prog ${s.prog} ${s.P}`); await snap('stuck'); if (process.env.SKIP) { const st = await p.evaluate(() => { const D = game.mode.director; if (D?.finish && D.m && !D.m.over) { D.finish(); return 1; } game.next(); return 2; }); void st; globalThis.played = 0; } else break; }
  const L = await p.evaluate(() => game.stages()); if (L.indexOf(s.stage) > L.indexOf(to) && to !== 'end') break;
}
console.log(`${bird}: ${errors} errors, ${bad} stuck, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (errors || bad) process.exitCode = 1;
await b.close(); srv.close();
