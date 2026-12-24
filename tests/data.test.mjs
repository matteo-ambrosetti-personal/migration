// Checks that the stories, the approved facts and the game's parts agree. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const src = `export { STORIES, ORDER } from './src/data/stories.js'; export { NPCS } from './src/data/npcs.js'; export { FOODS } from './src/data/foods.js'; export { BIOMES } from './src/data/biomes.js'; export { LOOKS } from './src/data/looks.js'; export { FLY } from './src/data/flight.js'; export { KINDS } from './src/game/missions.js'; export { BEASTS, LURKERS, HERDS } from './src/game/models.js'; export { RouteMap } from './src/game/map.js'; export { VOICES } from './src/game/audio.js'; export { default as roster } from './src/data/roster.json';`;
const out = await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', loader: { '.json': 'json' } });
const D = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const hunter = (id) => D.NPCS[id] || D.BEASTS[id] || D.LURKERS[id];
test('ten birds, each with a story, a body and a way of flying', () => {
  assert.equal(D.ORDER.length, 10);
  assert.deepEqual([...D.ORDER].sort(), D.roster.birds.map((b) => b.id).sort());
  for (const id of D.ORDER) { const S = D.STORIES[id]; for (const k of ['adult', 'juv', 'chick']) assert.ok(D.LOOKS[S.look][k], `${id} ${k}`); assert.ok(D.FLY[S.look], id); assert.ok(D.NPCS[S.npc], id); assert.equal(S.fx.length, 4); assert.ok(D.VOICES[S.call] && D.VOICES[S.chickCall], `${id} voice`); }
});
for (const id of D.ORDER) test(`${id}: every stop and flight can be built`, () => {
  const S = D.STORIES[id], b = D.roster.birds.find((q) => q.id === id), map = new D.RouteMap(b);
  assert.equal(S.legs.length, S.stops.length - 1);
  assert.ok(b.route.length >= S.stops.length, 'each stop has facts');
  S.stops.forEach((s, i) => {
    assert.ok(D.BIOMES[s.b], s.b);
    for (const [f] of s.f) assert.ok(D.FOODS[f], f);
    for (const n of s.n) assert.ok(D.NPCS[n], n);
    for (const h of s.hunters || []) assert.ok(hunter(h), h);
    if (s.herd) assert.ok(D.HERDS[s.herd], s.herd);
    for (const m of s.m) { assert.ok(D.KINDS[m.k], m.k); assert.ok(m.t && m.d); if (m.f) for (const f of m.f) assert.ok(D.FOODS[f], f); if (['friend', 'follow'].includes(m.k)) assert.ok(D.NPCS[m.id], m.id); if (['evade', 'raid'].includes(m.k)) assert.ok(hunter(m.id), m.id); }
    if (i < S.stops.length - 1) assert.ok(map.km(i) > 50, `leg ${i}`);
  });
  for (const l of [...S.legs, S.home]) { assert.ok(l.len > 500); for (const [, , q] of l.over) assert.ok(D.BIOMES[q], q); for (const h of l.haz || []) { const r = h.split(':'); assert.ok(['storm', 'wires', 'calm'].includes(r[0]) || hunter(r[1]), h); } }
});
