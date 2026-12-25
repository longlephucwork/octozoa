import { html } from '../../engine/engine.js';

export default ({ items, extras }) => ({
  page: {
    slug: 'bien-ban',
    title: 'Biên bản',
    view() {
      const all = items();
      const rooms = [...new Set(all.map((i) => i.room))].map((room) => ({ room, list: all.filter((i) => i.room === room) }));
      return html`<article class="report"><h1>Biên bản bàn giao theo phòng</h1><p>Ngày lập: ${new Date().toLocaleDateString('vi-VN')}</p>
        ${rooms.map(({ room, list }) => {
          const left = list.filter((i) => !i.done).length;
          return html`<h2>${room}: ${left ? `còn ${left} việc` : 'đạt'}</h2><ul>${list.map((i) => html`<li><strong>${i.title}</strong><small>${i.done ? 'Đã xong' : 'Chưa xong'}</small>${extras(i, { readOnly: true })}</li>`)}</ul>`;
        })}</article>`;
    },
  },
});
