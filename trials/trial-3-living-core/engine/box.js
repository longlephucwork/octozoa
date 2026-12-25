// The sandbox. Blocks run in a worker inside a frame that has no origin of its own: no network, no storage, no access to
// this page. A worker has its own thread, so a block that never ends is stopped and the page keeps working.
const PARTS = ['engine', 'slots', 'worker'];
const POLICY = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:";

// Runs in the frame: one worker for each request.
const relay = `onmessage = ({ data: { source, limit, message }, ports: [port] }) => {
  let inside, timer, worker;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const end = (result) => { clearTimeout(timer); worker?.terminate(); URL.revokeObjectURL(url); port.postMessage(result); };
  try {
    worker = new Worker(url);
    timer = setTimeout(() => end({ hung: true, inside }), limit);
    worker.onmessage = ({ data }) => { if ('inside' in data) inside = data.inside; else end(data); };
    worker.onerror = (e) => end({ error: { name: 'Error', message: e.message || 'worker' } });
    worker.postMessage(message);
  } catch (err) { end({ error: { name: err.name, message: err.message } }); }
};`;

let ready;
const open = async () => {
  const parts = await Promise.all(PARTS.map(async (name) => {
    const answer = await fetch(new URL(`./${name}.js`, import.meta.url));
    if (!answer.ok) throw new Error(`Không tải được ${name}.js`);
    return (await answer.text()).replace(/^import .*$/gm, '').replace(/^export /gm, '');
  }));
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts'); // never add allow-same-origin: it would undo the isolation
  frame.hidden = true;
  frame.title = 'Hộp cát chạy khối';
  frame.srcdoc = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="${POLICY}"><script>${relay}</script>`;
  await new Promise((done) => { frame.onload = done; document.body.append(frame); });
  return { frame, source: `(() => { 'use strict';\n${parts.join('\n')}\n})();` };
};

/** Asks the sandbox for one thing (see worker.js) and gives it `limit` milliseconds. When it takes longer, the error has
 * `hung: true` and `slot`, the slot whose block was running. Without a working sandbox no block runs at all. */
export async function box(kind, request, limit) {
  const { frame, source } = await (ready ??= open().catch((err) => { ready = undefined; throw err; }));
  const { port1, port2 } = new MessageChannel();
  let timer;
  const result = await new Promise((done) => {
    port1.onmessage = ({ data }) => done(data);
    timer = setTimeout(() => done({ error: { name: 'Error', message: 'Hộp cát không trả lời nên không khối nào được chạy.' } }), limit + 2000);
    frame.contentWindow.postMessage({ source, limit, message: { kind, request } }, '*', [port2]);
  });
  clearTimeout(timer);
  port1.close();
  if (result.hung) throw Object.assign(new Error(`${result.inside ? `Khối "${result.inside}"` : 'Khối này'} chạy quá ${limit / 1000} giây nên lõi đã dừng nó.`), { hung: true, slot: result.inside });
  if (result.error) throw Object.assign(new Error(result.error.message), { name: result.error.name });
  return result.reply;
}
