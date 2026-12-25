import { html } from '../../engine/engine.js';

export default ({ items, extras }) => ({
  page: {
    slug: 'khach',
    title: 'Khách xem',
    view() {
      const all = items();
      const done = all.filter((i) => i.done).length;
      const group = (title, list) => list.length > 0 && html`<h2>${title}</h2><ul class="items">${list.map((i) => html`<li class="${i.done ? 'done' : ''}">
        <div><strong>${i.title}</strong><small>${i.room}</small></div>${extras(i, { readOnly: true })}</li>`)}</ul>`;
      return html`<h1>Nhà của bạn đã xong ${done} trên ${all.length} việc kiểm tra cuối</h1>
        <div class="bar"><i style="width:${all.length ? Math.round((done / all.length) * 100) : 0}%"></i></div>
        ${group('Đang làm', all.filter((i) => !i.done))}${group('Đã xong', all.filter((i) => i.done))}`;
    },
  },
});
