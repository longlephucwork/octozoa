// The browser side of the engine: storage, pages, forms and the block picker.
import catalog from '../blocks/index.js';
import { html, start } from './engine.js';

const $ = (id) => document.getElementById(id);
const memory = {};
let storageWorks = true;
const read = (key) => {
  if (key in memory) return memory[key];
  try {
    return JSON.parse(localStorage.getItem(key)) ?? undefined;
  } catch {
    storageWorks = false;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (err.name === 'QuotaExceededError') throw new Error('Trình duyệt đã hết chỗ lưu. Thay đổi này chưa được lưu.');
    storageWorks = false;
    memory[key] = value;
  }
};
const storeFor = (id) => ({ get: () => read(`handover.block.${id}`), set: (value) => write(`handover.block.${id}`, value) });

const slots = [...new Set(catalog.map((b) => b.slot))];
const options = (slot) => catalog.filter((b) => b.slot === slot);
const chosen = (slot) => {
  const id = read('handover.chosen')?.[slot];
  return id === '' || options(slot).some((b) => b.id === id) ? id : options(slot)[0].id;
};

let app;
let failure = '';
const boot = async () => {
  app = await start(slots.map(chosen).filter(Boolean), (id) => import(`../blocks/${id}/block.js`), storeFor);
};

const picker = {
  slug: 'khoi',
  title: 'Các khối',
  view: () => html`<h1>Tháo một khối ra, lắp khối khác vào</h1><p>Ứng dụng tự ghép lại từ các khối được chọn. Dữ liệu của khối bị tháo vẫn được giữ.</p>
    <div class="slots">${slots.map((slot, i) => html`<label>${slot}<select id="slot-${String(i)}" data-slot="${slot}">
      ${options(slot).map((b) => html`<option value="${b.id}"${chosen(slot) === b.id ? html` selected` : ''}>${b.name}</option>`)}
      <option value=""${chosen(slot) ? '' : html` selected`}>Tháo ra</option></select></label>`)}</div>`,
};

const drafts = () => Object.fromEntries([...document.querySelectorAll('main input[id]:not([type=file])')].map((e) => [e.id, e.value]));
function draw(keep = drafts()) {
  const pages = [...app.pages, picker];
  const page = pages.find((p) => p.slug === location.hash.slice(1)) ?? pages[0];
  const focused = document.activeElement?.id;
  $('nav').innerHTML = pages.map((p) => html`<a href="#${p.slug}"${p === page ? html` aria-current="page"` : ''}>${p.title}</a>`).join('');
  let body;
  try {
    body = page.view();
  } catch (err) {
    console.error(err);
    body = html`<h1>Trang này chưa dùng được</h1><p>${err.message}</p>`;
  }
  $('main').innerHTML = body;
  for (const [id, value] of Object.entries(keep)) if ($(id)) $(id).value = value;
  if (focused) $(focused)?.focus();
  $('status').textContent = [failure, ...app.problems, storageWorks ? '' : 'Trình duyệt không cho lưu: dữ liệu sẽ mất khi đóng trang.'].filter(Boolean).join(' ');
}

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  let keep = drafts();
  failure = '';
  try {
    await app.run(e.target.dataset.do, new FormData(e.target));
    // What was typed elsewhere stays; the form that was sent starts empty.
    keep = Object.fromEntries(Object.entries(drafts()).filter(([id]) => !e.target.contains($(id))));
  } catch (err) {
    failure = err.message;
  }
  draw(keep);
});
document.addEventListener('change', async (e) => {
  if ('submit' in e.target.dataset && e.target.files.length) e.target.form.requestSubmit();
  if (e.target.dataset.slot) {
    write('handover.chosen', { ...read('handover.chosen'), [e.target.dataset.slot]: e.target.value });
    await boot();
    draw({});
  }
});
addEventListener('hashchange', () => { failure = ''; draw(); });

const hot = window.claude?.hot;
hot?.snapshot?.(drafts);
const open = async (saved) => { await boot(); draw(saved ?? {}); };
if (hot?.ready) hot.ready(open);
else open(hot?.data);
