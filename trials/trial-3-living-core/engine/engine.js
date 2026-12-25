// The engine. It defines the interfaces between blocks and knows no block by name.
//
// A block is TEXT: one function, `(api) => ({ actions?, items?, page?, itemExtra? })`:
//   items      { list(): [{ id, title, room, done, doneAt }] }      exactly one block may provide it
//   page       { slug, title, view(): html }                        many, each with its own slug
//   itemExtra  { view(item, { readOnly }): html }                   many, drawn inside every item
//   actions    { name(formData) }                                   run by <form data-do="blockId.name">
//   signals    { name(payload) }                                    many; called when any block sends that signal
//   answers    { name(...args): value }                             one block per name; read by ask(name, ...args)
//   rule       { check(actionName, formData): reason or nothing }   many; asked before every action, a reason refuses it
// `api` is what a block is given: { html, store, items(), extras(item, options), signal(name, payload), ask(name, ...args) }.
// A block never names another block: it sends a signal without knowing who receives it, and asks without knowing who answers.
// In the browser all of this runs in a sandbox (box.js, worker.js). What passes between blocks is copied, so none can change another's data.
// A block keeps nothing between two calls except what it puts in its store.

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Html extends String {}
const text = (v) =>
  v instanceof Html ? String(v) : Array.isArray(v) ? v.map(text).join('') : v == null || v === false ? '' : String(v).replace(/[&<>"']/g, (c) => escapes[c]);
/** Everything put into the template is escaped, except what html`` itself made. */
export const html = (parts, ...values) => new Html(parts.reduce((out, part, i) => out + text(values[i - 1]) + part));

const METHODS = { items: ['list'], page: ['view'], itemExtra: ['view'], rule: ['check'] };
const PORTS = [...Object.keys(METHODS), 'signals', 'answers'];
const TEXT = 20_000; // characters one form field may hold
const FILE = 20_000_000; // bytes one uploaded file may hold
const CALLS = 20_000; // times the core may enter a block for one start: a loop through the core must end too
const DEPTH = 5; // a signal sent while receiving a signal: how deep this may go before the core stops it

function check(id, block, loaded) {
  for (const [port, methods] of Object.entries(METHODS)) {
    if (!block[port]) continue;
    for (const m of methods) if (typeof block[port][m] !== 'function') throw new Error(`${id}: ${port}.${m} is missing`);
  }
  if (!PORTS.some((port) => block[port])) throw new Error(`${id}: provides nothing`);
  for (const name of Object.keys(block.answers ?? {})) if (loaded.some((b) => Object.hasOwn(b.answers ?? {}, name))) throw new Error(`${id}: another block already answers ${name}`);
  if (block.items && loaded.some((b) => b.items)) throw new Error(`${id}: another block already provides items`);
  if (block.page && !/^[a-z0-9-]+$/.test(block.page.slug)) throw new Error(`${id}: page.slug is not valid`);
  if (block.page && loaded.some((b) => b.page?.slug === block.page.slug)) throw new Error(`${id}: another block already has the page ${block.page.slug}`);
}

/** `texts` is { slot: text }, `compile(text)` gives the function in it, `storeFor(slot)` the slot's storage: { get(), set(value) }.
 * `hooks.fault(slot, error)` is told when a block fails inside another block's work. `hooks.signal(name, payload)` and
 * `hooks.action(name, form)` see every signal sent and every action that ran, so the gate can replay real examples.
 * `hooks.healthy(slot)` is told when an action used a block and it did not fail; `hooks.refused(name, reason)` when a rule stopped an action.
 * `hooks.inside(slot)` is told which block runs now, so one that never ends can be named. */
export function start(texts, compile, storeFor, hooks = {}) {
  const used = new Set(); // blocks that worked in the action now running
  const failed = new Set(); // blocks that failed in it
  const onFault = (slot, err) => { failed.add(slot); hooks.fault?.(slot, err); };
  const blocks = [];
  const problems = [];
  let depth = 0;
  let running;
  let calls = 0;
  const loops = new WeakMap(); // error of a loop through the core: the slot that was looping
  /** Counts a failure against `slot`, unless another block was looping: then the error goes on to that one. */
  const blame = (slot, err) => {
    if (loops.has(err)) {
      if (loops.get(err) !== slot) throw err;
      calls = 0;
    }
    onFault(slot, err);
  };
  const inside = (slot, work) => {
    if ((calls += 1) > CALLS) {
      const err = new Error('Khối này gọi lõi quá nhiều lần.');
      loops.set(err, running);
      throw err;
    }
    const outer = running;
    running = slot;
    hooks.inside?.(slot);
    try {
      return work();
    } finally {
      running = outer;
      hooks.inside?.(outer);
    }
  };
  const api = {
    /** The items, or an empty list when no block provides them or the one that does fails: that is never the fault of the block asking. */
    items() {
      const provider = blocks.find((b) => b.items);
      if (!provider) return [];
      try {
        const list = inside(provider.id, () => structuredClone(provider.items.list()));
        if (!Array.isArray(list) || !list.every((i) => ['id', 'title', 'room'].every((key) => typeof i?.[key] === 'string'))) throw new Error('items.list phải trả về danh sách việc, mỗi việc có id, title và room.');
        return list;
      } catch (err) {
        blame(provider.id, err);
        return [];
      }
    },
    // One broken extra must not take the item down with it.
    extras: (item, { readOnly = false } = {}) =>
      blocks.filter((b) => b.itemExtra).map((b) => {
        try {
          return inside(b.id, () => new Html(text(b.itemExtra.view(structuredClone(item), { readOnly })))); // made text here, so a bad result counts against this block
        } catch (err) {
          blame(b.id, err);
          return '';
        }
      }),
    // One broken receiver must not stop the sender or the other receivers.
    signal(name, payload) {
      if (depth >= DEPTH) return;
      hooks.signal?.(name, payload);
      depth += 1;
      try {
        for (const b of blocks) {
          if (!Object.hasOwn(b.signals ?? {}, name)) continue;
          try {
            inside(b.id, () => b.signals[name](structuredClone(payload)));
            used.add(b.id);
          } catch (err) {
            blame(b.id, err);
          }
        }
      } finally {
        depth -= 1;
      }
    },
    /** The answer, or undefined when no block answers this name (its slot is empty) or the answer fails. */
    ask(name, ...args) {
      const b = blocks.find((other) => Object.hasOwn(other.answers ?? {}, name));
      if (!b) return undefined;
      try {
        const answer = inside(b.id, () => structuredClone(b.answers[name](...structuredClone(args))));
        used.add(b.id);
        return answer;
      } catch (err) {
        blame(b.id, err);
        return undefined;
      }
    },
  };
  Object.values(api).forEach(Object.freeze); // every block gets these, so none may put anything on them
  for (const [id, source] of Object.entries(texts)) {
    try {
      const block = inside(id, () => compile(source)({ ...api, html, store: storeFor(id) }));
      check(id, block, blocks);
      blocks.push({ ...block, id });
    } catch (err) {
      console.error(id, err);
      problems.push(`Khối "${id}" không chạy được: ${err.message}`);
    }
  }
  return {
    problems,
    pages: blocks.filter((b) => b.page).map((b) => ({ ...b.page, id: b.id, view: () => inside(b.id, () => String(b.page.view())) })),
    async run(name, form) {
      const [id, action] = name.split('.');
      const block = blocks.find((b) => b.id === id);
      if (!Object.hasOwn(block?.actions ?? {}, action)) throw new Error(`Không có thao tác ${name}`);
      for (const value of form.values()) if (typeof value === 'string' ? value.length > TEXT : value.size > FILE) throw new Error('Nội dung hoặc tệp này quá lớn.');
      used.clear();
      failed.clear();
      const refuse = (reason) => { hooks.refused?.(name, reason); throw new Error(reason); };
      try {
        for (const b of blocks.filter((other) => other.rule)) {
          let reason;
          try {
            reason = inside(b.id, () => String(b.rule.check(name, form) || ''));
            used.add(b.id);
          } catch (err) {
            blame(b.id, err);
          }
          // A rule that cannot be checked refuses the action, also when it is the block answering its question that failed.
          // The reflex freezes the block that keeps failing.
          if (failed.size) refuse('Chưa kiểm được một quy tắc nên thao tác này tạm dừng. Hãy thử lại.');
          if (reason) refuse(reason);
        }
        await inside(id, () => block.actions[action](form));
        hooks.action?.(name, form);
      } finally {
        for (const slot of used) if (!failed.has(slot)) hooks.healthy?.(slot);
      }
    },
    /** Used by the gate only, on a copy of the data. Asks every rule about every action, and replays the signals in `seen`.
     * Throws on the first failure. Returns the signal names some block receives but no example exists for. */
    probe(seen) {
      let ids = [];
      try {
        ids = api.items().map((item) => item.id);
      } catch {
        // no block provides items: the rules are asked without an item
      }
      const names = blocks.flatMap((b) => Object.keys(b.actions ?? {}).map((action) => `${b.id}.${action}`));
      const asks = [
        ...Object.entries(seen.actions).map(([name, fields]) => [name, new Map(Object.entries(fields))]),
        ...names.flatMap((name) => [...ids, 'không-có'].map((id) => [name, new Map([['id', id]])])),
      ];
      for (const b of blocks.filter((other) => other.rule)) {
        for (const [name, form] of asks) {
          let reason;
          try {
            reason = b.rule.check(name, form);
          } catch (err) {
            throw new Error(`${b.id}: quy tắc hỏng khi hỏi về ${name}: ${err.message}`);
          }
          if (reason != null && reason !== false && typeof reason !== 'string') throw new Error(`${b.id}: quy tắc phải trả về lý do bằng chữ, hoặc không trả gì`);
        }
      }
      const untested = new Set();
      for (const b of blocks) {
        for (const name of Object.keys(b.signals ?? {})) {
          if (!Object.hasOwn(seen.signals, name)) {
            untested.add(name);
            continue;
          }
          try {
            b.signals[name](structuredClone(seen.signals[name]));
          } catch (err) {
            throw new Error(`${b.id}: hỏng khi nhận tín hiệu ${name}: ${err.message}`);
          }
        }
      }
      return [...untested];
    },
  };
}

/** The gate's trial. Starts everything on a copy of the data, draws every page, asks every rule, and replays the signals
 * and actions in `seen` ({ signals: { name: payload }, actions: { name: { field: text } } }). Throws if anything fails.
 * Returns { untested }: signal names a block receives that could not be tried, because none has been sent yet. */
export function tryOut(texts, compile, data, seen = { signals: {}, actions: {} }) {
  const copy = structuredClone(data);
  const faults = [];
  const app = start(texts, compile, (id) => ({ get: () => copy[id], set: (value) => { copy[id] = value; } }), { fault: (slot, err) => faults.push(`${slot}: ${err.message}`) });
  if (app.problems.length) throw new Error(app.problems.join(' '));
  for (const page of app.pages) page.view();
  const untested = app.probe(seen);
  if (faults.length) throw new Error(faults.join(' '));
  return { untested };
}
