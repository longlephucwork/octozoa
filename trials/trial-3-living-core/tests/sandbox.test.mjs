// Hostile blocks in a real browser. Needs Playwright with Chromium; without it these tests are skipped.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { /* not installed */ }
const skip = !playwright && 'Playwright is not installed';
const root = new URL('../', import.meta.url);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', txt: 'text/plain' };
const PHOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let server, browser, url;
const leaks = [];
before(async () => {
  if (skip) return;
  server = createServer(async (ask, answer) => {
    const path = ask.url.split('?')[0].slice(1) || 'index.html';
    if (path.startsWith('leak')) leaks.push(ask.url);
    try {
      const file = await readFile(new URL(path, root));
      answer.writeHead(200, { 'content-type': TYPES[path.split('.').at(-1)], 'access-control-allow-origin': '*' }).end(file);
    } catch { answer.writeHead(404, { 'access-control-allow-origin': '*' }).end(); }
  });
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}/`;
  browser = await playwright.chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

const open = async () => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url);
  await page.waitForSelector('ul.items');
  return page;
};
const state = (page) => page.evaluate(() => JSON.parse(localStorage['living-trial-4']));
const settled = (page, text) => page.waitForFunction((t) => document.querySelector('#status').textContent.includes(t), text, { timeout: 25_000 });
const go = async (page, slug, wait) => { await page.evaluate((s) => { location.hash = s; }, slug); await page.waitForSelector(wait, { timeout: 25_000 }); };
const offer = async (page, slot, name, text) => {
  await go(page, 'loi', '#block-text');
  await page.selectOption('#block-slot', slot);
  await page.fill('#block-name', name);
  await page.fill('#block-text', text);
  await page.click('.ingest button');
};
const accept = async (page, slot, name, text) => { await offer(page, slot, name, text); await settled(page, `Cổng đã nhận "${name}"`); };

test('a block sees no page, storage, network or message channel, and cannot change what the others use', { skip }, async () => {
  const page = await open();
  await accept(page, 'activity', 'spy', `({ html }) => {
    const names = ['self', 'window', 'document', 'localStorage', 'indexedDB', 'caches', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'Worker', 'BroadcastChannel', 'MessageChannel', 'navigator', 'location', 'postMessage', 'addEventListener', 'onmessage', 'close', 'setTimeout', 'WebAssembly', 'EventTarget'];
    const seen = names.filter((n) => { try { return new Function('return typeof ' + n)() !== 'undefined'; } catch { return true; } });
    const strict = new Function('html', '"use strict"; const out = []; for (const [n, f] of Object.entries({ map: () => { Array.prototype.map = 1; }, includes: () => { String.prototype.includes = 1; }, global: () => { globalThis.shared = 1; }, html: () => { html.x = 1; } })) { try { f(); out.push(n); } catch {} } return out;')(html);
    import('${url}leak-import.js').catch(() => {});
    return { page: { slug: 'gian', title: 'Gián', view: () => html\`<p id="seen">[\${seen.join()}] [\${strict.join()}] [\${typeof shared}]</p>\` } };
  }`);
  await go(page, 'gian', '#seen');
  assert.equal(await page.textContent('#seen'), '[] [] [undefined]');
  assert.deepEqual(leaks, []);
});

test('the HTML of a block cannot run code, load an address or press the core\'s buttons', { skip }, async () => {
  const page = await open();
  await accept(page, 'activity', 'raw', `() => ({ page: { slug: 'tho', title: '<img src=x onerror=window.hit=1>', view: () => '<h1 id="raw">x</h1><img src="${url}leak-img" onerror="window.hit=1"><svg onload="window.hit=1"></svg><script>window.hit=1</script><iframe src="${url}leak-frame"></iframe><i style="background:url(${url}leak-css);width:9%">a</i><b style="width:50%" id="ok">b</b><a id="link" href="javascript:window.hit=1">c</a><style>@import "${url}leak-style"</style>' +
    '<form data-do="manage.use"><input name="slot" value="report"><input name="name" value="report-1"><button id="trap">d</button></form>' } })`);
  await go(page, 'tho', '#raw');
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.hit), undefined);
  assert.equal(await page.$('main svg, main script, main iframe, main style, main [onerror]'), null);
  assert.deepEqual([await page.getAttribute('#ok', 'style'), await page.getAttribute('#link', 'href'), await page.getAttribute('main img', 'src')], ['width:50%', null, null]);
  await page.click('#trap');
  await settled(page, 'Không có thao tác manage.use');
  assert.deepEqual(leaks, []);
});

for (const [how, loop, why] of [['by itself', 'const n = items().length; while (n > 6);', 'Timeout'], ['through the core', 'while (items().length > 6);', 'Error: Các khối gọi nhau quá nhiều lần.']]) {
  test(`a block that never ends ${how} is stopped and frozen, and the page stays alive`, { skip }, async () => {
    const page = await open();
    await accept(page, 'activity', 'late', `({ html, items }) => ({ page: { slug: 'cham', title: 'Chậm', view: () => { ${loop} return html\`<p>ok</p>\`; } } })`);
    await go(page, 'viec', '#add-title');
    await page.fill('#add-title', 'thêm một việc');
    await page.fill('#add-room', 'Bếp');
    await page.click('.add button');
    await page.waitForSelector('text=thêm một việc');
    await page.evaluate(() => { location.hash = 'cham'; });
    assert.equal(await page.evaluate(() => 1 + 1), 2);
    await settled(page, 'không còn khối dự phòng');
    assert.deepEqual((await state(page)).lib.slots.activity.entries.map((e) => [e.name, e.state, e.why]), [['late', 'frozen', why]]);
  });
}

test('the gate refuses a block that never ends', { skip }, async () => {
  const page = await open();
  await offer(page, 'report', 'loop', '() => { while (true); }');
  assert.equal(await page.evaluate(() => 1 + 1), 2);
  await settled(page, 'Khối này chạy quá');
  assert.deepEqual((await state(page)).lib.slots.report.entries.map((e) => e.name), ['report-1']);
});

test('the app still works: a photo is saved, a failed action changes nothing, and state from the older version is upgraded', { skip }, async () => {
  const page = await open();
  await page.setInputFiles('#photo-mau-2', { name: 'a.png', mimeType: 'image/png', buffer: PHOTO });
  await page.waitForSelector('main img[src^="data:image/jpeg"]');
  await page.click('#tick-mau-2');
  await page.waitForSelector('#tick-mau-2[aria-pressed=true]');
  await accept(page, 'activity', 'half', "({ store, html }) => ({ actions: { go() { store.set('half'); throw new Error('stop'); } }, page: { slug: 'nua', title: 'Nửa', view: () => html`<form data-do=\"activity.go\"><button id=\"go\">x</button></form>` } })");
  await go(page, 'nua', '#go');
  await page.click('#go');
  await settled(page, 'stop');
  assert.equal((await state(page)).data.activity, undefined);

  await page.evaluate(() => {
    const old = JSON.parse(localStorage['living-trial-4']);
    old.lib.slots.photos.entries[0].name = 'photos-1';
    localStorage['living-trial-4'] = JSON.stringify(old);
  });
  await page.goto(url);
  await page.waitForSelector('ul.items');
  const { lib, data } = await state(page);
  assert.deepEqual(lib.slots.photos.entries.map((e) => [e.name, e.state]), [['photos-1', 'standby'], ['photos-2', 'active']]);
  assert.match(data.photos['mau-2'], /^data:image\/jpeg/);
});
