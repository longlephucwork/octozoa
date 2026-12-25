// The browser side: keeps the library and the data in storage, compiles blocks, draws pages, and calls the reflex when a block fails.
import { grow, prompt, reset, settle } from './brain.js';
import { admit, empty, fault, forget, healthy, remember, say, texts, thaw, use } from './core.js';
import { html, start, tryOut } from './engine.js';
import { checkKeeps, checkSlots, SLOT_TESTS } from './slots.js';

const FIRST = ['checklist', 'photos', 'report', 'client'];
const SLOTS = [...FIRST, 'rules', 'activity']; // the last two start empty
const SAMPLES = [
  { file: 'report-rooms', slot: 'report', name: 'theo-phong', label: 'Biên bản theo phòng' },
  { file: 'report-bar', slot: 'report', name: 'thanh-tien-do', label: 'Biên bản có lỗi ẩn' },
  { file: 'broken', slot: 'report', name: 'hong', label: 'Khối hỏng ngay' },
  { file: 'report-wrong', slot: 'report', name: 'ghi-sai', label: 'Biên bản ghi sai (không hỏng)' },
  { file: 'rule-photo', slot: 'rules', name: 'can-anh', label: 'Quy tắc: cần ảnh mới được xong' },
  { file: 'activity', slot: 'activity', name: 'nhat-ky', label: 'Khối nghe tín hiệu' },
];
const STATES = { active: 'Đang chạy', standby: 'Dự phòng', frozen: 'Đóng băng' };
const KEY = 'living-trial-4';
const $ = (id) => document.getElementById(id);

// state = { lib: see core.js, data: { slot: anything }, seen: { signals, actions } }. Data belongs to the slot, so it stays when the block changes.
// `seen` holds the last example of every signal sent and every action run. The gate replays them to a new block.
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
const storeFor = (slot) => ({ get: () => state.data[slot], set: (value) => save({ ...state, data: { ...state.data, [slot]: value } }) });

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
const gate = (candidate, data = state.data, keepFrom) => {
  const result = tryOut(candidate, compile, data, state.seen);
  checkSlots(candidate, compile);
  checkKeeps(candidate, compile);
  if (keepFrom) checkKeeps(candidate, compile, keepFrom);
  return result;
};
const textOnly = (form) => Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === 'string'));

let app;
let sample = null; // the page's way to ask an AI model; null when this view has none
let message = '';
let faults = [];
let growing = false;
const note = (text) => { const lib = structuredClone(state.lib); say(lib, text); save({ ...state, lib }); };
const well = (slot) => { if (state.lib.slots[slot].faults) save({ ...state, lib: healthy(state.lib, slot) }); };
const boot = () => {
  app = start(texts(state.lib), compile, storeFor, {
    fault: (slot, err) => faults.push([slot, `${err.name}: ${err.message}`]),
    healthy: well,
    refused: (name, reason) => note(`Quy tắc từ chối thao tác ${name}: ${reason}`),
    signal: (name, payload) => save({ ...state, seen: { ...state.seen, signals: { ...state.seen.signals, [name]: structuredClone(payload) } } }),
    action: (name, form) => save({ ...state, seen: { ...state.seen, actions: { ...state.seen.actions, [name]: textOnly(form) } } }),
  });
};
const change = (lib) => { save({ ...state, lib }); boot(); };

const manage = {
  admit(form) {
    const slot = String(form.get('slot'));
    const name = String(form.get('name')).trim();
    if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error('Tên khối chỉ gồm chữ thường không dấu, số và gạch nối.');
    const text = String(form.get('text')).trim().replace(/;$/, '');
    let next;
    try {
      next = admit(state.lib, slot, name, text, gate);
    } catch (err) {
      note(`Cổng từ chối "${name}" ở khe "${slot}": ${err.message}`);
      throw err;
    }
    change(next);
    const { untested } = gate({ ...texts(state.lib), [slot]: text });
    message = `Cổng đã nhận "${name}".${untested.length ? ` Chưa thử được tín hiệu ${untested.join(', ')} vì chưa có lần gửi nào để làm mẫu.` : ''}`;
  },
  use(form) { change(use(state.lib, String(form.get('slot')), String(form.get('name')))); },
  thaw(form) { change(thaw(state.lib, String(form.get('slot')), String(form.get('name')))); },
  forget(form) { change(forget(state.lib, Number(form.get('index')))); },
  async grow(form) {
    if (!sample) throw new Error('Lần xem này không có não AI.');
    if (growing) throw new Error('Não đang mọc một khối khác. Hãy chờ xong.');
    growing = true;
    $('status').textContent = 'Não đang mọc một khối mới. Việc này có thể mất một phút…';
    try {
      const slot = String(form.get('slot'));
      const result = await grow(state.lib, slot, async (shown) => (await sample(prompt(shown), { cache: false })).text, gate);
      change(settle(state.lib, slot, result, gate));
      message = state.lib.log[0].text;
    } finally {
      growing = false;
    }
  },
  reset() { change(reset(state.lib)); },
};
const act = (name, slot, entry, label) => html`<form data-do="manage.${name}"><input type="hidden" name="slot" value="${slot}">
  <input type="hidden" name="name" value="${entry.name}"><button id="${name}-${slot}-${entry.name}">${label}</button></form>`;
const page = {
  slug: 'loi',
  title: 'Lõi',
  view: () => html`<h1>Lõi và thư viện khối</h1>
    <p>Mỗi khe giữ nhiều khối đã qua cổng. Một khối lỗi 3 lần liền thì lõi đóng băng nó và chuyển sang khối dự phòng, không cần ai bấm.</p>
    <p class="brain"><b>Não AI:</b> ${!sample ? 'không có ở lần xem này.' : state.lib.brain?.off ? 'đang tắt vì cổng từ chối nhiều lượt liền.' : 'sẵn sàng.'}
      Đã gọi ${String(state.lib.brain?.calls ?? 0)} lần. Não chỉ nhận mã của khối và loại lỗi, không nhận dữ liệu của bạn. Khối nó viết phải qua cổng, rồi chờ bạn bấm Dùng.
      ${state.lib.brain?.off && html`<form data-do="manage.reset"><button id="brain-reset">Bật lại não</button></form>`}</p>
    <div class="library">${Object.entries(state.lib.slots).map(([slot, s]) => html`<section><h2>Khe ${slot}${s.locked ? html` <em>đang chờ chủ</em>` : ''}</h2>
      <ul>${s.entries.map((e) => html`<li class="${e.state}"><b>${e.name}</b><span>${STATES[e.state]}</span>
        ${e.state === 'standby' && act('use', slot, e, 'Dùng')}${e.state === 'frozen' && act('thaw', slot, e, 'Rã đông')}
        ${e.why && html`<small>${e.why}</small>`}</li>`)}</ul>
      ${SLOT_TESTS[slot] && html`<details><summary>Khe này có ${String(SLOT_TESTS[slot].length)} phép thử</summary><ul>${SLOT_TESTS[slot].map((t) => html`<li>${t.name}</li>`)}</ul></details>`}
      ${sample && !state.lib.brain?.off && s.entries.some((e) => e.state === 'frozen') && html`<form data-do="manage.grow"><input type="hidden" name="slot" value="${slot}"><button id="grow-${slot}">Nhờ não mọc khối thay</button></form>`}</section>`)}</div>
    <h2>Thêm khối vào thư viện</h2>
    <p class="samples">${SAMPLES.map((s) => html`<button type="button" id="sample-${s.file}" data-sample="${s.file}" data-slot="${s.slot}" data-name="${s.name}">${s.label}</button>`)}</p>
    <form class="ingest" data-do="manage.admit"><label>Khe<select id="block-slot" name="slot">${SLOTS.map((slot) => html`<option${slot === 'report' ? html` selected` : ''}>${slot}</option>`)}</select></label>
      <label>Tên khối<input id="block-name" name="name" required autocomplete="off"></label>
      <label>Mã<textarea id="block-text" name="text" rows="10" required spellcheck="false"></textarea></label><button>Đưa qua cổng</button></form>
    <h2>Trí nhớ của lõi</h2><p>Khi đóng băng một khối, lõi giữ lại dữ liệu đã làm nó hỏng. Cổng trí nhớ chỉ nhận ca nào lặp lại được và có khối khác chạy tốt trên đó. Khối mới phải qua được mọi ca đang giữ.</p>
    <ul class="memory">${state.lib.memory.length ? state.lib.memory.map((c, i) => html`<li class="${c.state}"><b>Khe ${c.slot}, từ "${c.from}"</b><span>${c.state === 'kept' ? 'Đang giữ' : 'Đã nghỉ'}</span>
      <form data-do="manage.forget"><input type="hidden" name="index" value="${String(i)}"><button id="forget-${String(i)}">Quên</button></form><small>${c.why}</small></li>`) : html`<li>Chưa nhớ ca nào.</li>`}</ul>
    <h2>Nhật ký của lõi</h2><ol class="log">${state.lib.log.length ? state.lib.log.map((line) => html`<li>${line.text ? `${new Date(line.at).toLocaleString('vi-VN')} · ` : ''}${line.text ?? line}</li>`) : html`<li>Chưa có gì.</li>`}</ol>`,
};

/** Draws the current page. A block that fails is retried, then frozen by the reflex, and the page is drawn again with what is left. */
function view(slug) {
  for (let turn = 0; turn < 20; turn++) {
    const pages = [...app.pages, page];
    const current = pages.find((p) => p.slug === slug) ?? pages[0];
    let body;
    try {
      body = current.view();
    } catch (err) {
      if (!current.id) throw err;
      faults.push([current.id, `${err.name}: ${err.message}`]);
    }
    if (!faults.length) {
      if (current.id) well(current.id);
      return { pages, current, body };
    }
    for (const [slot, why] of faults.splice(0)) {
      const result = fault(state.lib, slot, why);
      change(result.frozen ? remember(result.lib, slot, result.frozen, why, state.data, gate) : result.lib);
      if (result.did !== 'retry') message = state.lib.log.slice(0, 3).reverse().map((line) => line.text ?? line).join(' ');
    }
  }
  throw new Error('Lõi không vẽ được trang nào.');
}

const drafts = () => Object.fromEntries([...document.querySelectorAll('main input[id]:not([type=file]), main textarea')].map((e) => [e.id, e.value]));
function draw(keep = drafts()) {
  const focused = document.activeElement?.id;
  const { pages, current, body } = view(location.hash.slice(1));
  $('nav').innerHTML = pages.map((p) => html`<a href="#${p.slug}"${p === current ? html` aria-current="page"` : ''}>${p.title}</a>`).join('');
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
    const [owner, name] = e.target.dataset.do.split('.');
    if (owner === 'manage' && Object.hasOwn(manage, name)) await manage[name](new FormData(e.target));
    else await app.run(e.target.dataset.do, new FormData(e.target));
    keep = Object.fromEntries(Object.entries(drafts()).filter(([id]) => !e.target.contains($(id))));
  } catch (err) {
    message = `Không thực hiện được: ${err.message}`;
  }
  draw(keep);
});
document.addEventListener('click', async (e) => {
  const { sample, slot, name } = e.target.dataset;
  if (!sample) return;
  $('block-slot').value = slot;
  $('block-name').value = name;
  $('block-text').value = await (await fetch(`samples/${sample}.txt`)).text();
});
document.addEventListener('change', (e) => {
  if ('submit' in e.target.dataset && e.target.files.length) e.target.form.requestSubmit();
});
// Another tab saved: take its state, so this tab does not write over it.
addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue || !app) return;
  state = JSON.parse(e.newValue);
  boot();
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
    state = { lib: empty(SLOTS), data: {}, seen: { signals: {}, actions: {} } };
    const first = await Promise.all(FIRST.map(async (slot) => (await fetch(`blocks/${slot}.txt`)).text()));
    save({ ...state, lib: FIRST.reduce((lib, slot, i) => admit(lib, slot, `${slot}-1`, first[i].trim(), gate), state.lib) });
  }
  boot();
  draw(kept ?? {});
  // The answer comes later, or never: the page works without a brain and shows the button once there is one.
  window.claude?.use?.('sample').then((s) => { sample = s; if (s) draw(); }, () => {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(drafts);
if (hot?.ready) hot.ready(open);
else open(hot?.data);
