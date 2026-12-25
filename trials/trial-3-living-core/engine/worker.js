// Runs inside the sandbox, after engine.js and slots.js, all in one strict function (see box.js). One worker serves one request.
// The frame around it blocks the network and storage. This file keeps the blocks away from the core and from each other:
// before any block is compiled, every global a block does not need is removed and the rest is frozen.
const send = self.postMessage.bind(self);
const KEEP = new Set(`Object Function Array String Number Boolean Symbol BigInt Math JSON Date RegExp Map Set WeakMap WeakSet Promise Proxy Reflect Intl
Error TypeError RangeError SyntaxError ReferenceError EvalError URIError AggregateError ArrayBuffer DataView Uint8Array Uint8ClampedArray Uint16Array Uint32Array Int8Array
Int16Array Int32Array Float32Array Float64Array parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent encodeURI decodeURI NaN Infinity undefined
globalThis structuredClone btoa atob console TextEncoder TextDecoder Blob File createImageBitmap ImageBitmap OffscreenCanvas`.split(/\s+/));

function lockdown() {
  const random = crypto.getRandomValues.bind(crypto);
  for (let o = globalThis; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const key of Reflect.ownKeys(o)) if (!KEEP.has(key)) Reflect.deleteProperty(o, key);
  // The sandbox is not a secure context, so the browser's own randomUUID is missing here.
  const randomUUID = () => {
    const hex = Array.from(random(new Uint8Array(16)), (b, i) => (i === 6 ? (b & 15) | 64 : i === 8 ? (b & 63) | 128 : b).toString(16).padStart(2, '0')).join('');
    return hex.replace(/(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  };
  globalThis.crypto = { randomUUID };
  const seen = new Set();
  const todo = [globalThis, html, html``, function* () {}, async () => {}, async function* () {}, [][Symbol.iterator](), new Map().entries(), new Set().values(), ''[Symbol.iterator](), 'a'.matchAll(/a/g)];
  while (todo.length) {
    const o = todo.pop();
    if (o === null || (typeof o !== 'object' && typeof o !== 'function') || seen.has(o)) continue;
    seen.add(o);
    Object.freeze(o);
    todo.push(Object.getPrototypeOf(o));
    for (const key of Reflect.ownKeys(o)) {
      const { value, get, set } = Object.getOwnPropertyDescriptor(o, key);
      todo.push(value, get, set);
    }
  }
}

const compile = (text) => {
  const block = new Function(`return (${text}\n);`)();
  if (typeof block !== 'function') throw new Error('không có hàm nào trong đoạn này');
  return block;
};
const told = (err) => ({ name: String(err?.name ?? 'Error'), message: String(err?.message ?? err) });

/** Starts the app on `data` and collects what happened, for the page to save. */
function open({ texts, data }) {
  const out = { faults: [], healthy: [], refused: [], signals: {}, actions: {}, changed: {} };
  const app = start(texts, compile, (slot) => ({ get: () => data[slot], set: (value) => { data[slot] = out.changed[slot] = value; } }), {
    inside: (slot) => send({ inside: slot }),
    fault: (slot, err) => out.faults.push([slot, `${told(err).name}: ${told(err).message}`]),
    healthy: (slot) => out.healthy.push(slot),
    refused: (name, reason) => out.refused.push([name, reason]),
    signal: (name, payload) => { out.signals[name] = structuredClone(payload); },
    action: (name, form) => { out.actions[name] = Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === 'string')); },
  });
  return { app, out };
}

const requests = {
  /** Draws the page `slug`, or the first one; the core's own page, `core`, is drawn outside. */
  view({ slug, core, ...state }) {
    const { app, out } = open(state);
    const page = app.pages.find((p) => p.slug === slug) ?? (slug === core ? undefined : app.pages[0]);
    let body = '';
    try {
      if (page) body = String(page.view());
    } catch (err) {
      out.faults.push([page.id, `${told(err).name}: ${told(err).message}`]);
    }
    return { ...out, body, id: page?.id, pages: app.pages.map((p) => ({ id: p.id, slug: p.slug, title: String(p.title) })), problems: app.problems };
  },
  async run({ name, fields, ...state }) {
    const { app, out } = open(state);
    const form = new Map(fields);
    try {
      await app.run(name, form);
    } catch (err) {
      out.error = told(err);
    }
    return out;
  },
  gate({ texts, data, seen, keep }) {
    const result = tryOut(texts, compile, data, seen);
    checkSlots(texts, compile);
    checkKeeps(texts, compile);
    if (keep) checkKeeps(texts, compile, keep);
    return result;
  },
};

self.onmessage = async ({ data: { kind, request } }) => {
  try {
    lockdown();
    send({ reply: await requests[kind](request) });
  } catch (err) {
    send({ error: told(err) });
  }
};
