import assert from 'node:assert/strict';
import { test } from 'node:test';
import catalog from '../blocks/index.js';
import { html, start } from '../engine/engine.js';

const load = (id) => import(`../blocks/${id}/block.js`);
const boot = (ids, from = load) => {
  const data = {};
  return start(ids, from, (id) => ({ get: () => data[id], set: (v) => { data[id] = structuredClone(v); } }));
};
const form = (o) => new Map(Object.entries(o));
const slots = [...new Set(catalog.map((b) => b.slot))];
// Every way to fill the slots, including leaving one empty.
const setups = slots.reduce((all, slot) => all.flatMap((ids) => ['', ...catalog.filter((b) => b.slot === slot).map((b) => b.id)].map((id) => [...ids, id])), [[]]).map((ids) => ids.filter(Boolean));

test(`all ${setups.length} setups start, and every page draws when there is a list`, async () => {
  for (const ids of setups) {
    const app = await boot(ids);
    assert.deepEqual(app.problems, [], ids.join());
    for (const page of app.pages) {
      if (ids.includes('checklist')) assert.ok(String(page.view()).length > 50, `${ids} ${page.slug}`);
      else assert.throws(() => page.view(), /danh sách việc/);
    }
  }
});

test('an added item reaches every page, escaped; only the staff page has forms', async () => {
  const app = await boot(slots.map((s) => catalog.find((b) => b.slot === s).id));
  await app.run('checklist.add', form({ title: '<img src=x onerror=1>', room: 'Bếp' }));
  for (const page of app.pages) {
    const out = String(page.view());
    assert.ok(out.includes('&lt;img src=x') && !out.includes('<img src=x'), page.slug);
    assert.equal(out.includes('<form'), page.slug === 'viec', page.slug);
  }
});

test('ticking and unticking; empty input is refused', async () => {
  const app = await boot(['checklist']);
  const done = () => String(app.pages[0].view()).match(/aria-pressed="true"/g).length;
  const before = done();
  await app.run('checklist.toggle', form({ id: 'mau-2' }));
  assert.equal(done(), before + 1);
  await app.run('checklist.toggle', form({ id: 'mau-2' }));
  assert.equal(done(), before);
  await assert.rejects(app.run('checklist.add', form({ title: ' ', room: 'Bếp' })));
  await assert.rejects(app.run('checklist.constructor', form({})));
});

test('broken blocks are kept out or contained', async () => {
  const bad = {
    crash: () => { throw new Error('x'); },
    half: () => ({ page: { slug: 'a' } }),
    second: () => ({ items: { list: () => [] } }),
    extra: () => ({ itemExtra: { view() { throw new Error('x'); } } }),
  };
  const log = console.error;
  console.error = () => {};
  const app = await boot(['checklist', ...Object.keys(bad)], async (id) => (bad[id] ? { default: bad[id] } : load(id)));
  assert.equal(app.problems.length, 3);
  assert.match(String(app.pages[0].view()), /Thêm việc/);
  console.error = log;
});

test('html escapes values and keeps nested html', () => assert.equal(String(html`<b title="${'"'}">${['<', html`<i>`]}</b>`), '<b title="&quot;">&lt;<i></b>'));
