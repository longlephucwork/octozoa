import { html } from '../../engine/engine.js';

export default ({ items, extras }) => ({
  page: {
    slug: 'bien-ban',
    title: 'Biên bản',
    view() {
      const all = items();
      return html`<article class="report"><h1>Biên bản kiểm tra trước bàn giao</h1>
        <p>Ngày lập: ${new Date().toLocaleDateString('vi-VN')}. Đã xong ${all.filter((i) => i.done).length} trên ${all.length} việc.</p>
        <ol>${all.map((i) => html`<li><strong>${i.title}</strong><small>${i.room} · ${i.done ? 'Đã xong' : 'Chưa xong'}</small>${extras(i, { readOnly: true })}</li>`)}</ol></article>`;
    },
  },
});
