import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { admit, empty, fault, FAULTS, forget, healthy, remember, texts, thaw, use } from '../engine/core.js';
import { start, tryOut } from '../engine/engine.js';
import { checkKeeps, checkSlots } from '../engine/slots.js';
import { BREAK, grow, prompt, reset, settle, TRIES } from '../engine/brain.js';

const read = (path) => readFileSync(new URL(`../${path}.txt`, import.meta.url), 'utf8');
const compile = (text) => new Function(`return (${text}\n);`)();
const quietly = async (fn) => { const log = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = log; } };
const FIRST = ['checklist', 'photos', 'report', 'client'];
const SLOTS = [...FIRST, 'rules', 'activity'];
const done = (n) => ({ checklist: Array.from({ length: 6 }, (_, i) => ({ id: `v${i}`, title: `Việc ${i}`, room: 'Bếp', done: i < n, doneAt: null })) });
const gate = (data, seen) => (t, on = data, keepFrom) => { const result = tryOut(t, compile, on, seen); checkSlots(t, compile); checkKeeps(t, compile); if (keepFrom) checkKeeps(t, compile, keepFrom); return result; };
const first = async (data = done(2)) => { let lib = empty(SLOTS); for (const slot of FIRST) lib = await admit(lib, slot, slot, read(`blocks/${slot}`), gate(data)); return lib; };
const run = (lib, data) => start(texts(lib), compile, (id) => ({ get: () => data[id], set: (v) => { data[id] = v; } }));
const report = (lib, data) => run(lib, data).pages.find((p) => p.id === 'report');
const failTimes = (lib, slot, n) => { let did, frozen; for (let i = 0; i < n; i++) ({ lib, did, frozen } = fault(lib, slot, 'x')); return { lib, did, frozen }; };

test('the gate refuses a broken block and the library does not change', () => quietly(async () => {
  const lib = await first();
  await assert.rejects(async () => await admit(lib, 'report', 'bad', read('samples/broken'), gate(done(2))));
  assert.deepEqual(lib.slots.report.entries.map((e) => e.name), ['report']);
}));

test('a block with a hidden bug passes the gate, then the reflex freezes it and switches back', async () => {
  const data = done(2);
  let lib = use(await admit(await first(data), 'report', 'bar', read('samples/report-bar'), gate(data)), 'report', 'bar');
  assert.match(String(report(lib, data).view()), /thanh tiến độ/);
  data.checklist = done(4).checklist; // the user ticks two more items: the bug appears
  let did;
  for (let i = 0; i < FAULTS; i++) {
    assert.throws(() => report(lib, data).view(), RangeError);
    ({ lib, did } = fault(lib, 'report', 'Invalid count value'));
  }
  assert.equal(did, 'switched');
  assert.deepEqual(lib.slots.report.entries.map((e) => [e.name, e.state]), [['report', 'active'], ['bar', 'frozen']]);
  assert.match(String(report(lib, data).view()), /Biên bản kiểm tra trước bàn giao/);
  assert.equal(data.checklist.length, 6); // the slot's data is untouched by the switch
});

test('fewer faults than the limit only retry, and a healthy draw forgets them', async () => {
  const { lib, did } = failTimes(await first(), 'report', FAULTS - 1);
  assert.equal(did, 'retry');
  assert.equal(healthy(lib, 'report').slots.report.faults, 0);
  assert.equal(lib.slots.report.entries[0].state, 'active');
});

test('with no standby the slot is left empty and the rest of the app still runs', async () => {
  const data = done(2);
  const { lib, did } = failTimes(await first(data), 'report', FAULTS);
  assert.equal(did, 'empty');
  const app = run(lib, data);
  assert.deepEqual(app.problems, []);
  assert.deepEqual(app.pages.map((p) => p.id), ['checklist', 'client']);
  app.pages.forEach((p) => p.view());
});

test('two freezes in a row lock the slot, and thawing unlocks it', async () => {
  const data = done(2);
  let lib = await admit(await admit(await first(data), 'report', 'b', read('samples/report-rooms'), gate(data)), 'report', 'c', read('samples/report-bar'), gate(data));
  let did;
  ({ lib, did } = failTimes(lib, 'report', FAULTS));
  assert.equal(did, 'switched');
  ({ lib, did } = failTimes(lib, 'report', FAULTS));
  assert.equal(did, 'locked');
  assert.equal(texts(lib).report, undefined); // "c" is approved but the core no longer switches by itself
  assert.throws(() => use(lib, 'report', 'report'), /đóng băng/);
  lib = use(thaw(lib, 'report', 'report'), 'report', 'report');
  assert.equal(lib.slots.report.locked, false);
  assert.equal(texts(lib).report, read('blocks/report'));
});

const frozenBar = async () => {
  const data = done(2);
  const lib = use(await admit(await first(data), 'report', 'bar', read('samples/report-bar'), gate(data)), 'report', 'bar');
  data.checklist = done(4).checklist;
  const { lib: after, frozen } = failTimes(lib, 'report', FAULTS);
  return { data, lib: after, frozen };
};

test('the memory gate keeps a checked failure, and the same bug cannot enter the library again', () => quietly(async () => {
  const { data, lib, frozen } = await frozenBar();
  assert.equal(frozen, 'bar');
  const mem = await remember(lib, 'report', frozen, 'x', data, gate(data));
  assert.deepEqual(mem.memory.map((c) => [c.from, c.state]), [['bar', 'kept']]);
  const calm = done(2); // on this data the bug does not show, so only the remembered case can catch it
  await assert.rejects(async () => await admit(mem, 'report', 'bar-again', read('samples/report-bar'), gate(calm)), /đã nhớ/);
  await assert.doesNotReject(async () => await admit(lib, 'report', 'bar-again', read('samples/report-bar'), gate(calm))); // without memory it gets in
  await admit(mem, 'report', 'rooms', read('samples/report-rooms'), gate(calm)); // a good block still passes
  assert.equal((await remember(mem, 'report', frozen, 'x', data, gate(data))).memory.length, 1); // no duplicates
  assert.equal(forget(mem, 0).memory.length, 0);
}));

test('the memory gate refuses a lesson it cannot check', () => quietly(async () => {
  const { data, lib } = await frozenBar();
  // not reproducible: on calm data the frozen block does not fail
  assert.equal((await remember(lib, 'report', 'bar', 'x', done(2), gate(data))).memory.length, 0);
  // nothing else passes: every block fails on this data, so the cause is outside the block
  const poison = { checklist: 'not a list' };
  const out = await remember(lib, 'report', 'bar', 'x', poison, gate(data));
  assert.equal(out.memory.length, 0);
  assert.match(out.log[0].text, /ngoài khối/);
}));

test('a remembered case goes stale when the running block also fails on it, and is retired', () => quietly(async () => {
  const { data, lib } = await frozenBar();
  const mem = await remember(lib, 'report', 'bar', 'x', data, gate(data));
  mem.memory[0].data = { checklist: 'not a list' }; // the data shape changed since the lesson was learned
  const out = await admit(mem, 'report', 'rooms', read('samples/report-rooms'), gate(done(2)));
  assert.equal(out.memory[0].state, 'retired');
  assert.ok(out.slots.report.entries.some((e) => e.name === 'rooms'));
}));

const form = (id) => new Map([['id', id]]);

test('a signal reaches a block the sender never names, and a broken receiver does not stop the sender', async () => {
  const data = done(2);
  let lib = await admit(await first(data), 'activity', 'log', read('samples/activity'), gate(data));
  let app = run(lib, data);
  await app.run('checklist.toggle', form('v3'));
  assert.equal(data.checklist[3].done, true);
  assert.match(data.activity[0].text, /Đã xong: Việc 3/);
  assert.match(String(app.pages.find((p) => p.id === 'activity').view()), /Việc 3/);

  const seen = [];
  const bad = "() => ({ signals: { 'item.toggled': () => { throw new Error('deaf'); } } })";
  lib = await admit(await first(data), 'activity', 'bad', bad, gate(data));
  app = start(texts(lib), compile, (id) => ({ get: () => data[id], set: (v) => { data[id] = v; } }), { fault: (slot, err) => seen.push([slot, err.message]) });
  await app.run('checklist.toggle', form('v4'));
  assert.equal(data.checklist[4].done, true); // the sender finished its work
  assert.deepEqual(seen, [['activity', 'deaf']]); // and the core was told which slot failed
});

test('a rule block refuses an action across two blocks, and lets it through when the photo slot is empty', async () => {
  const data = done(2);
  const ruled = await admit(await first(data), 'rules', 'need-photo', read('samples/rule-photo'), gate(data));
  let app = run(ruled, data);
  await assert.rejects(app.run('checklist.toggle', form('v3')), /thêm ảnh/);
  assert.equal(data.checklist[3].done, false);
  data.photos = { v3: 'data:image/png;base64,AA' };
  await app.run('checklist.toggle', form('v3'));
  assert.equal(data.checklist[3].done, true);
  await app.run('checklist.toggle', form('v0')); // reopening a done item needs no photo
  assert.equal(data.checklist[0].done, false);

  const { lib: noPhotos } = failTimes(ruled, 'photos', FAULTS); // the photo block is frozen, its slot is empty
  app = run(noPhotos, data);
  await app.run('checklist.toggle', form('v5'));
  assert.equal(data.checklist[5].done, true);
});

test('a rule that cannot be checked refuses the action and reports its own slot', async () => {
  const data = done(2);
  const seen = [];
  const bad = "() => ({ rule: { check() { throw new Error('broken rule'); } } })"; // put in without the gate, which would refuse it
  const app = start({ ...texts(await first(data)), rules: bad }, compile, (id) => ({ get: () => data[id], set: (v) => { data[id] = v; } }), { fault: (slot) => seen.push(slot) });
  await assert.rejects(app.run('checklist.toggle', form('v3')), /quy tắc/);
  assert.equal(data.checklist[3].done, false);
  assert.deepEqual(seen, ['rules']);
});

test('the gate asks a new rule about every action before accepting it', async () => {
  const data = done(2);
  const lib = await first(data);
  const tryRule = (text) => admit(lib, 'rules', 'r', text, gate(data));
  await assert.rejects(async () => tryRule("() => ({ rule: { check() { throw new Error('broken rule'); } } })"), /quy tắc hỏng khi hỏi về checklist\.add/);
  await assert.rejects(async () => tryRule("() => ({ rule: { check: (a, f) => (a === 'checklist.toggle' ? f.get('id').nope.x : null) } })"), /checklist\.toggle/);
  await assert.rejects(async () => tryRule('() => ({ rule: { check: () => true } })'), /bằng chữ/);
  await assert.rejects(async () => tryRule("() => ({ rule: { check: 'not a function' } })"), /rule\.check is missing/);
  await tryRule(read('samples/rule-photo'));
});

test('the gate replays real signals and actions to a new block, and says which signals it could not try', async () => {
  const data = done(2);
  const seen = { signals: {}, actions: {} };
  const lib = await first(data);
  const deaf = "() => ({ signals: { 'item.toggled': (e) => e.title.nope.x } })";
  assert.deepEqual(tryOut({ ...texts(lib), activity: deaf }, compile, data, seen).untested, ['item.toggled']); // no example yet: it gets in

  const app = start(texts(lib), compile, (id) => ({ get: () => data[id], set: (v) => { data[id] = v; } }), {
    signal: (name, payload) => { seen.signals[name] = payload; },
    action: (name, form) => { seen.actions[name] = Object.fromEntries(form); },
  });
  await app.run('checklist.toggle', form('v3'));
  assert.deepEqual(seen, { signals: { 'item.toggled': { id: 'v3', title: 'Việc 3', done: true } }, actions: { 'checklist.toggle': { id: 'v3' } } });

  await assert.rejects(async () => await admit(lib, 'activity', 'deaf', deaf, gate(data, seen)), /hỏng khi nhận tín hiệu item\.toggled/);
  const before = structuredClone(data);
  const ok = await admit(lib, 'activity', 'log', read('samples/activity'), gate(data, seen));
  assert.deepEqual(tryOut({ ...texts(ok), activity: read('samples/activity') }, compile, data, seen).untested, ['photo.added']);
  assert.deepEqual(data, before); // the replay wrote only to the copy
});

const afterFreeze = async () => {
  const data = done(2);
  let lib = use(await admit(await first(data), 'report', 'bar', read('samples/report-bar'), gate(data)), 'report', 'bar');
  data.checklist = done(4).checklist;
  let frozen;
  for (let i = 0; i < FAULTS; i++) ({ lib, frozen } = fault(lib, 'report', "RangeError: Invalid count value: -1"));
  return { data, lib: await remember(lib, 'report', frozen, 'RangeError', data, gate(data)) };
};

test('the brain grows a replacement: it sees code and an error code, never data, and the gate still decides', async () => {
  const { data, lib } = await afterFreeze();
  const seen = [];
  const fixed = read('samples/report-bar').replace('3 - done', 'Math.max(0, 3 - done)');
  const answers = [read('samples/report-bar'), '```js\n' + fixed + '\n```'];
  const result = await grow(lib, 'report', async (shown) => { seen.push(shown); return answers[seen.length - 1]; }, gate(data));
  assert.equal(result.tries, 2);
  assert.equal(seen[0].frozen.code, 'RangeError');
  assert.equal(seen[1].tried[0].refused, 'RangeError'); // the core, not the brain, remembers what was tried
  assert.doesNotMatch(JSON.stringify(seen) + prompt(seen[1]), /Việc \d|Bếp/); // nothing from the app's data
  const grown = result.lib.slots.report.entries.at(-1);
  assert.deepEqual([grown.name, grown.state], ['bar-ai', 'standby']); // approved, but the owner still chooses
  assert.equal(lib.slots.report.entries.length, 2); // the library given in was not changed
  assert.match(String(report(use(result.lib, 'report', 'bar-ai'), data).view()), /4 trên 6/);
});

test('a brain that keeps failing is switched off by the core until the owner resets it', async () => {
  const { data, lib } = await afterFreeze();
  let calls = 0;
  const bad = async () => { calls += 1; return read('samples/broken'); };
  let result = await quietly(() => grow(lib, 'report', bad, gate(data)));
  for (let i = 1; i < BREAK; i++) result = await quietly(() => grow(result.lib, 'report', bad, gate(data)));
  assert.equal(result.lib.brain.off, true);
  assert.equal(calls, TRIES * BREAK);
  result = await grow(result.lib, 'report', bad, gate(data));
  assert.equal(calls, TRIES * BREAK); // off means the brain is not called at all
  assert.equal(result.lib.slots.report.entries.length, 2);
  const silent = await grow(reset(result.lib), 'report', async () => { throw new Error('no network'); }, gate(data));
  assert.match(silent.why, /không trả lời/);
});

test('slot tests refuse a block that draws without failing but shows a wrong result', async () => {
  const data = done(2);
  const lib = await first(data);
  const wrong = read('samples/report-wrong');
  tryOut({ ...texts(lib), report: wrong }, compile, data); // the old gate alone lets it in: nothing fails
  await assert.rejects(async () => await admit(lib, 'report', 'wrong', wrong, gate(data)), /không đạt phép thử của khe "ghi đủ mọi việc/);
  const raw = "({ html, items }) => ({ page: { slug: 'bien-ban', title: 'Biên bản', view: () => html([items().map((i) => `<li><strong>${i.title}</strong><small>${i.done ? 'Đã xong' : 'Chưa xong'}</small></li>`).join('')]) } })";
  await assert.rejects(async () => await admit(lib, 'report', 'raw', raw, gate(data)), /phép thử của khe/); // puts titles into the page without escaping
  for (const ok of ['blocks/report', 'samples/report-rooms', 'samples/report-bar']) checkSlots({ ...texts(lib), report: read(ok) }, compile); // every approved kind passes
});

test('block tests: a replacement must keep what the frozen block showed, and a block must pass its own', async () => {
  const { data, lib } = await afterFreeze();
  const bar = read('samples/report-bar');
  const seen = [];
  const answers = [read('blocks/report'), bar.replace('3 - done', 'Math.max(0, 3 - done)')]; // first: a working report that drops the bar
  const result = await grow(lib, 'report', async (shown) => { seen.push(shown); return answers[seen.length - 1]; }, gate(data));
  assert.equal(seen[1].tried[0].refused, 'KeptTest'); // passes the gate and the slot tests, refused only for dropping the bar
  assert.equal(result.tries, 2);
  await admit(lib, 'report', 'plain2', read('blocks/report'), gate(data)); // the same plain block is fine when it replaces nothing
  await assert.rejects(async () => await admit(lib, 'report', 'liar', bar.replace("'██· 2 trên 3'", "'███ 2 trên 3'"), gate(done(2))), /không giữ được phép thử của chính nó/);
});

test('a rule refuses the action when the block answering its question fails, and the answering block is blamed', async () => {
  const data = done(2);
  const told = { fault: [], healthy: [], refused: [] };
  const hooks = { fault: (slot) => told.fault.push(slot), healthy: (slot) => told.healthy.push(slot), refused: (name) => told.refused.push(name) };
  const photos = "() => ({ answers: { 'photo.has': (id) => { if (id === 'v3') throw new Error('storage'); return true; } } })";
  const app = start({ ...texts(await first(data)), photos, rules: read('samples/rule-photo') }, compile, (id) => ({ get: () => data[id], set: (v) => { data[id] = v; } }), hooks);
  await assert.rejects(app.run('checklist.toggle', form('v3')), /quy tắc/);
  assert.equal(data.checklist[3].done, false);
  assert.deepEqual(told, { fault: ['photos'], healthy: ['rules'], refused: ['checklist.toggle'] });
  await app.run('checklist.toggle', form('v4')); // it answers again: both blocks did their part
  assert.equal(data.checklist[4].done, true);
  assert.deepEqual(told.healthy, ['rules', 'photos', 'rules']);
  await assert.rejects(app.run('checklist.add', new Map([['title', 'x'.repeat(20_001)]])), /quá lớn/);
});

test('a remembered case keeps only the slots the failure needs', () => quietly(async () => {
  const { data, lib } = await frozenBar();
  const mem = await remember(lib, 'report', 'bar', 'x', { ...data, photos: { v1: 'private' }, activity: [] }, gate(data));
  assert.deepEqual(Object.keys(mem.memory[0].data), ['checklist']);
}));

test('a slow brain does not undo what changed while it was thinking, and a silent one is given up', async () => {
  const { data, lib } = await afterFreeze();
  const fixed = read('samples/report-bar').replace('3 - done', 'Math.max(0, 3 - done)');
  const result = await grow(lib, 'report', async () => fixed, gate(data));
  const meanwhile = await admit(lib, 'activity', 'log', read('samples/activity'), gate(data));
  const out = await settle(meanwhile, 'report', result, gate(data));
  assert.equal(out.slots.activity.entries.length, 1);
  assert.equal(out.slots.report.entries.at(-1).name, 'bar-ai');
  assert.equal(out.brain.calls, 1);
  const silent = await grow(lib, 'report', () => new Promise(() => {}), gate(data), 5);
  assert.match(silent.why, /không trả lời/);
  assert.equal((await settle(meanwhile, 'report', silent, gate(data))).slots.activity.entries.length, 1);
});

test('a bad result counts against the block that gave it, never against the block that asked', async () => {
  const data = done(2);
  const good = texts(await first(data));
  const draw = (changed, slug) => {
    const blamed = [];
    const app = start({ ...good, ...changed }, compile, (id) => ({ get: () => data[id], set: (v) => { data[id] = v; } }), { fault: (slot) => blamed.push(slot) });
    app.pages.find((p) => p.slug === slug).view();
    return [...new Set(blamed)];
  };
  for (const list of ['() => 42', '() => [null]', "() => { throw new Error('x'); }", "() => [{ get id() { throw new Error('x'); } }]"]) assert.deepEqual(draw({ checklist: `() => ({ items: { list: ${list} } })` }, 'bien-ban'), ['checklist']);
  assert.deepEqual(draw({ photos: "() => ({ itemExtra: { view: () => ({ toString() { throw new Error('x'); } }) } })" }, 'khach'), ['photos']);
  assert.deepEqual(draw({ photos: '({ items }) => ({ itemExtra: { view() { while (items()); } } })' }, 'khach'), ['photos']); // a loop through the core
  const { checklist: _, ...rest } = good; // with the slot empty the other pages still draw
  start(rest, compile, (id) => ({ get: () => data[id], set() {} })).pages.forEach((p) => p.view());
});
