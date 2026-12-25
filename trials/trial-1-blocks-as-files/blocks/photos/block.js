import { html } from '../../engine/engine.js';

// shortcut: photos live in the browser's storage (about 5 MB, some 50 photos); move to a server before real use.
async function shrink(file) {
  let picture;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new Error('Không đọc được ảnh này. Hãy chọn ảnh JPG, PNG hoặc WebP.');
  }
  const scale = Math.min(1, 900 / Math.max(picture.width, picture.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: picture.width * scale, height: picture.height * scale });
  canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.7);
}

export default ({ store }) => ({
  actions: {
    async save(form) {
      const photo = await shrink(form.get('photo'));
      store.set({ ...store.get(), [form.get('id')]: photo });
    },
  },
  itemExtra: {
    view(item, { readOnly }) {
      const photo = store.get()?.[item.id];
      const image = photo && html`<img src="${photo}" alt="Ảnh: ${item.title}">`;
      if (readOnly) return image ?? '';
      return html`<form class="photo" data-do="photos.save"><input type="hidden" name="id" value="${item.id}">
        <label>${image ?? ''}<span>${photo ? 'Đổi ảnh' : 'Thêm ảnh'}</span><input type="file" name="photo" id="photo-${item.id}" accept="image/*" data-submit aria-label="Ảnh cho việc: ${item.title}"></label></form>`;
    },
  },
});
