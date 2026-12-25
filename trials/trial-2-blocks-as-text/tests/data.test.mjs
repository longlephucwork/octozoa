import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { start, tryOut } from '../engine/engine.js';

const read = (path) => readFileSync(new URL(`../${path}.txt`, import.meta.url), 'utf8');
const compile = (text) => new Function(`return (${text}\n);`)();
const base = Object.fromEntries(['checklist', 'photos', 'report', 'client'].map((id) => [id, read(`blocks/${id}`)]));
const run = (texts, data = {}) => start(texts, compile, (id) => ({ get: () => data[id], set: (v) => { data[id] = v; } }));
const quiet = (fn) => { const log = console.error; console.error = () => {}; try { return fn(); } finally { console.error = log; } };

test('all blocks run from text alone', () => {
  const app = run(base);
  assert.deepEqual(app.problems, []);
  assert.deepEqual(app.pages.map((p) => p.slug), ['viec', 'bien-ban', 'khach']);
});
test('a new version of a block keeps its data', async () => {
  const data = { photos: { 'mau-2': 'data:image/png;base64,AA' } };
  const second = base.photos.replace('Đổi ảnh', 'Ảnh khác');
  assert.notEqual(second, base.photos);
  const out = String(run({ ...base, photos: second }, data).pages[0].view());
  assert.ok(out.includes('Ảnh khác') && out.includes('base64,AA'));
});
test('a block the engine never heard of plugs in', async () => {
  const app = run({ ...base, urgent: read('samples/urgent') });
  await app.run('urgent.toggle', new Map([['id', 'mau-2']]));
  assert.match(String(app.pages[2].view()), /<b>Gấp<\/b>/);
});
test('bad text is refused and the trial never touches real data', () => quiet(() => {
  const data = {};
  for (const bad of [read('samples/broken'), 'not code (', '() => { throw new Error("x") }', '({}) => ({})']) assert.throws(() => tryOut({ ...base, report: bad }, compile, data));
  tryOut({ ...base, writer: '({ store }) => { store.set(1); return { itemExtra: { view: () => "" } }; }' }, compile, data);
  assert.deepEqual(data, {});
}));
