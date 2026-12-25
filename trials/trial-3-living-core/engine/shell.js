// The browser side: keeps the library and the data in storage, asks the sandbox to run the blocks, shows their pages, and calls the reflex
// when a block fails. No block code runs in this page.
import { box } from './box.js';
import { grow, prompt, reset, settle } from './brain.js';
import { admit, empty, fault, forget, healthy, remember, say, texts, thaw, use } from './core.js';
import { clean } from './clean.js';
import { html } from './engine.js';
import { SLOT_TESTS } from './slots.js';

const FIRST = { checklist: 'checklist-1', photos: 'photos-2', report: 'report-1', client: 'client-1' }; // slot: name of the block that comes with the app
const SLOTS = [...Object.keys(FIRST), 'rules', 'activity']; // the last two start empty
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
const DRAW = 3000; // milliseconds the blocks may take to draw a page
const TRY = 5000; // to pass the gate
const WORK = 15_000; // and to run an action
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
const change = (lib) => save({ ...state, lib });
/** Changes the library through slow work. If it changed meanwhile, here or in another tab, the work is done again on the new one. */
async function update(work) {
  for (;;) {
    const { lib } = state;
    const next = await work(lib);
    if (state.lib === lib) return change(next);
  }
}
const gate = (candidate, data = state.data, keep) => box('gate', { texts: candidate, data, seen: state.seen, keep }, TRY);

let sample = null; // the page's way to ask an AI model; null when this view has none
let message = '';
let faults = [];
let shown; // the slot whose block drew the page on screen; undefined for the core's own page
let growing = false;
const note = (text) => { const lib = structuredClone(state.lib); say(lib, text); change(lib); };
const well = (slot) => { if (state.lib.slots[slot].faults) change(healthy(state.lib, slot)); };

/** Runs one action in the sandbox. What it changed is saved only when it succeeds. */
async function run(name, form) {
  let done;
  try {
    done = await box('run', { texts: texts(state.lib), data: state.data, name, fields: [...form.entries()] }, WORK);
  } catch (err) {
    if (err.hung) faults.push([err.slot ?? name.split('.')[0], 'Timeout']);
    throw err;
  }
  done.healthy.forEach(well);
  for (const [action, reason] of done.refused) note(`Quy tắc từ chối thao tác ${action}: ${reason}`);
  faults.push(...done.faults);
  if (done.error) throw new Error(done.error.message);
  const seen = { signals: { ...state.seen.signals, ...done.signals }, actions: { ...state.seen.actions, ...done.actions } };
  save({ ...state, seen, data: { ...state.data, ...done.changed } });
}

const manage = {
  async admit(form) {
    const slot = String(form.get('slot'));
    const name = String(form.get('name')).trim();
    if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error('Tên khối chỉ gồm chữ thường không dấu, số và gạch nối.');
    const text = String(form.get('text')).trim().replace(/;$/, '');
    try {
      await update((lib) => admit(lib, slot, name, text, gate));
    } catch (err) {
      note(`Cổng từ chối "${name}" ở khe "${slot}": ${err.message}`);
      throw err;
    }
    const { untested } = await gate({ ...texts(state.lib), [slot]: text });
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
      await update((lib) => settle(lib, slot, result, gate));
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
async function view(slug) {
  for (let turn = 0; turn < 20; turn++) {
    let drawn;
    try {
      drawn = await box('view', { texts: texts(state.lib), data: state.data, slug, core: page.slug }, DRAW);
      faults.push(...drawn.faults);
    } catch (err) {
      if (!err.hung || !err.slot) throw err;
      faults.push([err.slot, 'Timeout']);
    }
    if (!faults.length) {
      if (Object.keys(drawn.changed).length) save({ ...state, data: { ...state.data, ...drawn.changed } });
      if (drawn.id) well(drawn.id);
      return { ...drawn, pages: [...drawn.pages, page] };
    }
    for (const [slot, why] of faults.splice(0)) {
      const result = fault(state.lib, slot, why);
      change(result.lib);
      // shortcut: a block that never ends leaves no remembered case, because checking it would hang for seconds each time; the gate's time limit is what stops the next one.
      if (result.frozen && why === 'Timeout') note(`Cổng trí nhớ không thử lại "${result.frozen}" vì khối này không dừng.`);
      else if (result.frozen) await update((lib) => remember(lib, slot, result.frozen, why, state.data, gate));
      if (result.did !== 'retry') message = state.lib.log.slice(0, 3).reverse().map((line) => line.text ?? line).join(' ');
    }
  }
  throw new Error('Lõi không vẽ được trang nào.');
}

// Drawing and actions wait for the sandbox, so they take turns.
let last = Promise.resolve();
const turn = (work) => (last = last.then(work).catch((err) => { console.error(err); $('status').textContent = err.message; }));

const drafts = () => Object.fromEntries([...document.querySelectorAll('main input[id]:not([type=file]), main textarea')].map((e) => [e.id, e.value]));
async function draw(done) {
  const { pages, id, body, problems } = await view(location.hash.slice(1));
  const keep = Object.fromEntries(Object.entries(drafts()).filter(([field]) => !done?.contains($(field)))); // the fields of a finished form start empty
  const focused = document.activeElement?.id;
  const current = pages.find((p) => p.id === id);
  shown = id;
  $('nav').innerHTML = pages.map((p) => html`<a href="#${p.slug}"${p === current ? html` aria-current="page"` : ''}>${p.title}</a>`).join('');
  if (id) $('main').replaceChildren(clean(body));
  else $('main').innerHTML = page.view();
  for (const [field, value] of Object.entries(keep)) if ($(field)) $(field).value = value;
  if (focused) $(focused)?.focus();
  $('status').textContent = [message, ...problems, saved ? '' : 'Trình duyệt không cho lưu: dữ liệu sẽ mất khi đóng trang.'].filter(Boolean).join(' ');
}

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const fields = new FormData(form);
  const task = form.getAttribute('data-do') ?? '';
  const [owner, name] = task.split('.');
  // Only the core's own page may ask for the core's own work, so a block cannot draw a button that approves a block.
  const mine = owner === 'manage' && shown === undefined && Object.hasOwn(manage, name);
  const work = async () => {
    message = '';
    try {
      await (mine ? manage[name](fields) : run(task, fields));
      return form;
    } catch (err) {
      message = `Không thực hiện được: ${err.message}`;
    }
  };
  // The brain may need minutes, so only its result takes a turn.
  if (mine && name === 'grow') work().then((done) => turn(() => draw(done)));
  else turn(async () => draw(await work()));
});
document.addEventListener('click', async (e) => {
  const { sample, slot, name } = e.target.dataset;
  if (!sample || shown !== undefined) return;
  $('block-slot').value = slot;
  $('block-name').value = name;
  $('block-text').value = await (await fetch(`samples/${sample}.txt`)).text();
});
document.addEventListener('change', (e) => {
  if ('submit' in e.target.dataset && e.target.files.length) e.target.form.requestSubmit();
});
// Another tab saved: take its state, so this tab does not write over it.
addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue || !state) return;
  state = JSON.parse(e.newValue);
  turn(() => draw());
});
addEventListener('hashchange', () => turn(() => { message = ''; return draw(); }));

async function open(kept) {
  try {
    state = JSON.parse(localStorage.getItem(KEY));
  } catch {
    saved = false;
  }
  state ??= { lib: empty(SLOTS), data: {}, seen: { signals: {}, actions: {} } };
  for (const [slot, name] of Object.entries(FIRST)) {
    const { entries } = state.lib.slots[slot];
    if (entries.some((e) => e.name === name)) continue;
    const old = entries.find((e) => e.state === 'active');
    const text = (await (await fetch(`blocks/${slot}.txt`)).text()).trim();
    await update((lib) => admit(lib, slot, name, text, gate));
    if (old?.name === `${slot}-1`) change(use(state.lib, slot, name)); // a newer version of the block that came with the app
  }
  await draw();
  for (const [field, value] of Object.entries(kept ?? {})) if ($(field)) $(field).value = value;
  // The answer comes later, or never: the page works without a brain and shows the button once there is one.
  window.claude?.use?.('sample').then((s) => { sample = s; if (s) turn(() => draw()); }, () => {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(drafts);
const begin = (kept) => turn(() => open(kept));
if (hot?.ready) hot.ready(begin);
else begin(hot?.data);
