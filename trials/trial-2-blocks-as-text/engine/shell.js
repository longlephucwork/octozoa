// The browser side: keeps blocks as text in storage, compiles them, draws pages, takes in new blocks.
import { html, start, tryOut } from './engine.js';

const FIRST = ['checklist', 'photos', 'report', 'client'];
const SAMPLES = [
  { file: 'report', id: 'report', label: 'Biên bản theo phòng' },
  { file: 'urgent', id: 'urgent', label: 'Khối mới: đánh dấu gấp' },
  { file: 'broken', id: 'report', label: 'Khối bị lỗi' },
];
const KEY = 'code-as-data';
const $ = (id) => document.getElementById(id);

// state = { blocks: { id: { versions: [text], active: index or null } }, data: { id: anything } }
let state;
let saved = true;
function save(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (err) {
    if (err.name === 'QuotaExceededError') throw new Error('Trình duyệt đã hết chỗ lưu. Thay đổi này chưa được lưu.');
    saved = false;
  }
  state = next;
}
const storeFor = (id) => ({ get: () => state.data[id], set: (value) => save({ ...state, data: { ...state.data, [id]: value } }) });

// Text becomes a function here. An inline script runs at once, so the result is ready on the next line.
function compile(text) {
  let problem = 'không có hàm nào trong đoạn này';
  const onError = (e) => { problem = e.message; e.preventDefault(); };
  delete window.loadedBlock;
  addEventListener('error', onError);
  const script = document.createElement('script');
  script.textContent = `window.loadedBlock = (${text}\n);`;
  document.head.append(script);
  script.remove();
  removeEventListener('error', onError);
  if (typeof window.loadedBlock !== 'function') throw new Error(problem);
  return window.loadedBlock;
}

const active = (blocks) => Object.fromEntries(Object.entries(blocks).filter(([, b]) => b.active !== null).map(([id, b]) => [id, b.versions[b.active]]));
let app;
let message = '';
const boot = () => { app = start(active(state.blocks), compile, storeFor); };

const manage = {
  ingest(form) {
    const id = String(form.get('id')).trim();
    const text = String(form.get('text')).trim().replace(/;$/, '');
    if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error('Tên khối chỉ gồm chữ thường không dấu, số và gạch nối.');
    const versions = [...(Object.hasOwn(state.blocks, id) ? state.blocks[id].versions : []), text];
    const blocks = { ...state.blocks, [id]: { versions, active: versions.length - 1 } };
    tryOut(active(blocks), compile, state.data);
    save({ ...state, blocks });
    boot();
    message = `Đã nạp "${id}" bản ${versions.length} và đang chạy.`;
  },
};
const page = {
  slug: 'khoi',
  title: 'Các khối',
  view: () => html`<h1>Nạp mã như dữ liệu</h1><p>Dán mã của một khối. Ứng dụng chạy thử trên bản sao dữ liệu; đạt thì mới dùng, không đạt thì giữ bản cũ.</p>
    <p class="samples">${SAMPLES.map((s) => html`<button type="button" id="sample-${s.file}" data-sample="${s.file}" data-id="${s.id}">${s.label}</button>`)}</p>
    <form class="ingest" data-do="manage.ingest"><label>Tên khối<input id="block-id" name="id" required autocomplete="off"></label>
      <label>Mã<textarea id="block-text" name="text" rows="12" required spellcheck="false"></textarea></label><button>Nạp và chạy</button></form>
    <h2>Đang có</h2><div class="slots">${Object.entries(state.blocks).map(([id, b]) => html`<label>${id}<select id="use-${id}" data-use="${id}">
      ${b.versions.map((_, i) => html`<option value="${String(i)}"${b.active === i ? html` selected` : ''}>Bản ${i + 1}</option>`)}
      <option value=""${b.active === null ? html` selected` : ''}>Tháo ra</option></select></label>`)}</div>`,
};

const drafts = () => Object.fromEntries([...document.querySelectorAll('main input[id]:not([type=file]), main textarea')].map((e) => [e.id, e.value]));
function draw(keep = drafts()) {
  const pages = [...app.pages, page];
  const current = pages.find((p) => p.slug === location.hash.slice(1)) ?? pages[0];
  const focused = document.activeElement?.id;
  $('nav').innerHTML = pages.map((p) => html`<a href="#${p.slug}"${p === current ? html` aria-current="page"` : ''}>${p.title}</a>`).join('');
  let body;
  try {
    body = current.view();
  } catch (err) {
    console.error(err);
    body = html`<h1>Trang này chưa dùng được</h1><p>${err.message}</p>`;
  }
  $('main').innerHTML = body;
  for (const [id, value] of Object.entries(keep)) if ($(id)) $(id).value = value;
  if (focused) $(focused)?.focus();
  $('status').textContent = [message, ...app.problems, saved ? '' : 'Trình duyệt không cho lưu: dữ liệu sẽ mất khi đóng trang.'].filter(Boolean).join(' ');
}

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  let keep = drafts();
  message = '';
  try {
    const name = e.target.dataset.do;
    if (name === 'manage.ingest') manage.ingest(new FormData(e.target));
    else await app.run(name, new FormData(e.target));
    keep = Object.fromEntries(Object.entries(drafts()).filter(([id]) => !e.target.contains($(id))));
  } catch (err) {
    message = `Không thực hiện được: ${err.message}`;
  }
  draw(keep);
});
document.addEventListener('click', async (e) => {
  const { sample, id } = e.target.dataset;
  if (!sample) return;
  $('block-id').value = id;
  $('block-text').value = await (await fetch(`samples/${sample}.txt`)).text();
});
document.addEventListener('change', (e) => {
  if ('submit' in e.target.dataset && e.target.files.length) e.target.form.requestSubmit();
  const id = e.target.dataset.use;
  if (!id) return;
  message = '';
  try {
    save({ ...state, blocks: { ...state.blocks, [id]: { ...state.blocks[id], active: e.target.value === '' ? null : Number(e.target.value) } } });
    boot();
  } catch (err) {
    message = err.message;
  }
  draw();
});
addEventListener('hashchange', () => { message = ''; draw(); });

async function open(kept) {
  try {
    state = JSON.parse(localStorage.getItem(KEY));
  } catch {
    saved = false;
  }
  if (!state) {
    const texts = await Promise.all(FIRST.map(async (id) => (await fetch(`blocks/${id}.txt`)).text()));
    save({ blocks: Object.fromEntries(FIRST.map((id, i) => [id, { versions: [texts[i].trim()], active: 0 }])), data: {} });
  }
  boot();
  draw(kept ?? {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(drafts);
if (hot?.ready) hot.ready(open);
else open(hot?.data);
