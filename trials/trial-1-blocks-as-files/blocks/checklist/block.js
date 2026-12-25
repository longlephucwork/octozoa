import { html } from '../../engine/engine.js';

const SAMPLE = [
  ['Phòng khách', 'Sơn lại góc tường bị ố cạnh cửa sổ', true],
  ['Phòng khách', 'Thay viên gạch nứt trước cửa chính'],
  ['Bếp', 'Chỉnh cánh tủ trên bị lệch'],
  ['Bếp', 'Bơm lại keo quanh chậu rửa', true],
  ['Phòng tắm tầng 1', 'Xử lý nước đọng ở góc sàn'],
  ['Cầu thang', 'Siết lại tay vịn tầng 2'],
].map(([room, title, done = false], i) => ({ id: `mau-${i + 1}`, room, title, done, doneAt: null }));

export default ({ store, extras }) => {
  const read = () => store.get() ?? SAMPLE;
  const field = (form, name, label, max) => {
    const value = String(form.get(name) ?? '').trim();
    if (!value) throw new Error(`Hãy nhập ${label}.`);
    if (value.length > max) throw new Error(`Phần ${label} dài quá ${max} ký tự.`);
    return value;
  };

  const row = (item) => html`<li class="${item.done ? 'done' : ''}">
    <form data-do="checklist.toggle"><input type="hidden" name="id" value="${item.id}">
      <button class="tick" id="tick-${item.id}" aria-pressed="${String(item.done)}" aria-label="Đã xong: ${item.title}"></button></form>
    <div><strong>${item.title}</strong><small>${item.room}</small></div>
    ${extras(item)}
  </li>`;

  return {
    items: { list: () => read().map((item) => ({ ...item })) },
    actions: {
      add(form) {
        const title = field(form, 'title', 'việc cần làm', 200);
        const room = field(form, 'room', 'vị trí', 80);
        store.set([{ id: crypto.randomUUID(), title, room, done: false, doneAt: null }, ...read()]);
      },
      toggle(form) {
        store.set(read().map((item) => (item.id === form.get('id') ? { ...item, done: !item.done, doneAt: item.done ? null : Date.now() } : item)));
      },
    },
    page: {
      slug: 'viec',
      title: 'Việc',
      view() {
        const items = read();
        const left = items.filter((item) => !item.done).length;
        const rooms = [...new Set(items.map((item) => item.room))];
        return html`<section class="hero"><p class="big">${left}</p><div><h1>${left ? 'việc còn lại trước bàn giao' : 'Sẵn sàng bàn giao'}</h1>
            <p>Đã xong ${items.length - left} trên ${items.length} việc</p></div></section>
          <form class="add" data-do="checklist.add">
            <label>Việc cần làm<input id="add-title" name="title" maxlength="200" required autocomplete="off"></label>
            <label>Vị trí<input id="add-room" name="room" maxlength="80" required list="rooms" autocomplete="off"></label>
            <datalist id="rooms">${rooms.map((room) => html`<option value="${room}"></option>`)}</datalist>
            <button>Thêm việc</button></form>
          <ul class="items">${items.map(row)}</ul>`;
      },
    },
  };
};
