// The engine. It defines the interfaces between blocks and knows no block by name.
//
// A block is `export default (api) => ({ actions?, items?, page?, itemExtra? })`:
//   items      { list(): [{ id, title, room, done, doneAt }] }      exactly one block may provide it
//   page       { slug, title, view(): html }                        many, each with its own slug
//   itemExtra  { view(item, { readOnly }): html }                   many, drawn inside every item
//   actions    { name(formData) }                                   run by <form data-do="blockId.name">
// `api` is all a block gets: { store, items(), extras(item, options) }. Blocks never import each other.

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Html extends String {}
const text = (v) =>
  v instanceof Html ? String(v) : Array.isArray(v) ? v.map(text).join('') : v == null || v === false ? '' : String(v).replace(/[&<>"']/g, (c) => escapes[c]);
/** Everything put into the template is escaped, except what html`` itself made. */
export const html = (parts, ...values) => new Html(parts.reduce((out, part, i) => out + text(values[i - 1]) + part));

const METHODS = { items: ['list'], page: ['view'], itemExtra: ['view'] };

function check(id, block, loaded) {
  for (const [port, methods] of Object.entries(METHODS)) {
    if (!block[port]) continue;
    for (const m of methods) if (typeof block[port][m] !== 'function') throw new Error(`${id}: ${port}.${m} is missing`);
  }
  if (!Object.keys(METHODS).some((port) => block[port])) throw new Error(`${id}: provides nothing`);
  if (block.items && loaded.some((b) => b.items)) throw new Error(`${id}: another block already provides items`);
  if (block.page && !/^[a-z0-9-]+$/.test(block.page.slug)) throw new Error(`${id}: page.slug is not valid`);
  if (block.page && loaded.some((b) => b.page?.slug === block.page.slug)) throw new Error(`${id}: another block already has the page ${block.page.slug}`);
}

/** `load(id)` gives a block's module, `storeFor(id)` its own storage: { get(), set(value) }. */
export async function start(ids, load, storeFor) {
  const blocks = [];
  const problems = [];
  const api = {
    items() {
      const provider = blocks.find((b) => b.items);
      if (!provider) throw new Error('Chưa có khối nào cung cấp danh sách việc.');
      return provider.items.list();
    },
    // One broken extra must not take the item down with it.
    extras: (item, { readOnly = false } = {}) =>
      blocks.filter((b) => b.itemExtra).map((b) => {
        try {
          return b.itemExtra.view(item, { readOnly });
        } catch (err) {
          console.error(b.id, err);
          return '';
        }
      }),
  };
  for (const id of ids) {
    try {
      const block = (await load(id)).default({ ...api, store: storeFor(id) });
      check(id, block, blocks);
      blocks.push({ ...block, id });
    } catch (err) {
      console.error(id, err);
      problems.push(`Khối "${id}" không chạy được: ${err.message}`);
    }
  }
  return {
    problems,
    pages: blocks.filter((b) => b.page).map((b) => b.page),
    async run(name, form) {
      const [id, action] = name.split('.');
      const block = blocks.find((b) => b.id === id);
      if (!Object.hasOwn(block?.actions ?? {}, action)) throw new Error(`Không có thao tác ${name}`);
      await block.actions[action](form);
    },
  };
}
