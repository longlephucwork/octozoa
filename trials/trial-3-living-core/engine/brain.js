// The brain slot: how the AI sub-core is connected. The core calls the brain, never the reverse.
// `brain(report)` is any function that returns block text. It gets code and error codes only, never the app's data,
// and its answer is only a candidate: the gate decides. The brain keeps no memory; what it tried is kept here, by the core.
import { admit, say } from './core.js';

export const TRIES = 3; // candidates the brain may offer in one request
export const BREAK = 2; // failed requests in a row before the core switches the brain off and waits for the owner
export const BUDGET = 30; // calls to the brain in all, until the owner resets it
export const WAIT = 120_000; // milliseconds the brain may take for one answer
export const SIZE = 20_000; // characters of block text the core accepts from the brain

const CODES = ['SyntaxError', 'RangeError', 'TypeError', 'ReferenceError'];
/** An error becomes a code from a fixed list, so text written by a block or a customer never reaches the brain. */
export const code = (err) => CODES.find((c) => err?.name === c || String(err?.message ?? err).includes(c)) ?? 'Error';
const clean = (text) => String(text).trim().replace(/^```\w*\n?|```$/g, '').trim().replace(/;$/, '');
const within = (ms, answer) => {
  let timer;
  return Promise.race([answer, new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(timer));
};
const state = (lib) => lib.brain ?? { calls: 0, failed: 0, off: false };

/** What the brain is shown about one slot: the frozen block, why it failed (a code), the blocks that work, and what was tried. */
export function report(lib, slot) {
  const entries = lib.slots[slot]?.entries ?? [];
  const frozen = entries.findLast((e) => e.state === 'frozen');
  if (!frozen) throw new Error(`Khe "${slot}" không có khối đóng băng nào để thay.`);
  return { slot, frozen: { name: frozen.name, text: frozen.text, code: code(frozen.why) }, working: entries.filter((e) => e.state !== 'frozen').map((e) => ({ name: e.name, text: e.text })), tried: [] };
}

/** Asks the brain to grow a replacement for the frozen block of a slot. A candidate that passes the gate enters the library
 * as standby: the owner still chooses to use it. Returns { lib, name, tries } or { lib, why }. */
export async function grow(lib, slot, brain, check, wait = WAIT) {
  const next = structuredClone(lib);
  const b = (next.brain = { ...state(next) });
  const stop = (why) => { say(next, `Não không mọc được khối cho khe "${slot}": ${why}.`); return { lib: next, why }; };
  if (b.off) return stop('não đang tắt, chờ chủ bật lại');
  const shown = report(next, slot);
  for (let tries = 1; tries <= TRIES; tries++) {
    if (b.calls >= BUDGET) return stop('đã hết số lần gọi não');
    b.calls += 1;
    let text;
    let refused;
    try {
      text = clean(await within(wait, brain(structuredClone(shown))));
    } catch {
      return stop('não không trả lời');
    }
    if (!text || text.length > SIZE) refused = 'Shape';
    else {
      let name = `${shown.frozen.name}-ai`;
      for (let n = 2; next.slots[slot].entries.some((e) => e.name === name); n++) name = `${shown.frozen.name}-ai${n}`;
      try {
        const grown = await admit(next, slot, name, text, (t, on) => check(t, on, { slot, text: shown.frozen.text })); // must also keep the frozen block's own tests
        grown.brain = { ...b, failed: 0 };
        say(grown, `Não mọc "${name}" cho khe "${slot}" sau ${tries} lần thử. Khối đang dự phòng, chờ chủ chọn.`);
        return { lib: grown, name, tries };
      } catch (err) {
        refused = String(err.message).includes('ca lõi đã nhớ') ? 'RememberedCase' : String(err.message).includes('không giữ được') ? 'KeptTest' : code(err);
      }
    }
    shown.tried.push({ text: text.slice(0, SIZE), refused });
  }
  b.failed += 1;
  if (b.failed >= BREAK) {
    b.off = true;
    return stop(`cổng từ chối ${BREAK} lượt liền nên lõi tắt não`);
  }
  return stop(`cổng từ chối cả ${TRIES} khối`);
}

/** Puts the result of `grow` into the library as it is now. The brain is slow, so the library may have changed since it was asked. */
export async function settle(now, slot, { lib, name }, check) {
  const next = name ? await admit(now, slot, name, lib.slots[slot].entries.find((e) => e.name === name).text, check) : structuredClone(now);
  next.brain = lib.brain;
  say(next, lib.log[0].text);
  return next;
}

/** The owner's choice: switch the brain back on and give it a new budget. */
export function reset(lib) {
  const next = structuredClone(lib);
  next.brain = { calls: 0, failed: 0, off: false };
  say(next, 'Chủ bật lại não.');
  return next;
}

/** The words sent to an AI model. Everything in it is code or a code; nothing comes from the app's data. */
export const prompt = (shown) => `You repair one block of a small web app. A block is JavaScript text: ONE arrow function, (api) => ({ ... }).
api gives: html (a tagged template that escapes values), store ({ get(), set(value) }, this slot's own data), items() (the list of
{ id, title, room, done, doneAt }), extras(item, options), signal(name, payload), ask(name, ...args).
A block may return: page { slug, title, view(): html }, actions { name(formData) }, itemExtra { view(item, { readOnly }) }, signals, answers, rule,
and keeps: [{ name, data, shows }], tests of its own: on that data its page must contain the text in shows. Your block must pass the frozen block's keeps; copy them into your block.
It must not use the network, storage, document, window, eval or import, and must not name another block.

Slot: ${shown.slot}
The block below ran, then failed while drawing with error type ${shown.frozen.code}. It can fail on some data only.
<frozen>
${shown.frozen.text}
</frozen>
${shown.working.map((w) => `A block of the same slot that works:\n<working>\n${w.text}\n</working>`).join('\n')}
${shown.tried.map((t) => `You already offered this and the gate refused it (${t.refused}):\n<refused>\n${t.text}\n</refused>`).join('\n')}
Write a replacement that keeps what the frozen block shows the user, keeps its page slug and title, and cannot fail on any data
(empty list, every item done, missing fields). Answer with the function text only: no explanation, no code fence.`;
