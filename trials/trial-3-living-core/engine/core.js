// The living part of the core: a library of blocks for each slot, and the reflex that freezes a broken block.
// It knows no block by name and never runs block code itself: `check` (the gate) is passed in, and may answer later, because the sandbox does.
//
// lib = { slots: { slot: { entries: [{ name, text, state, why? }], faults, freezes, locked } }, memory: [case], log: [{ at, text }], brain?: see brain.js }
// A case is { slot, from, why, data, state }: the data on which block `from` failed. state is 'kept' or 'retired'.
// state is 'active' (fills the slot), 'standby' (approved, the way back) or 'frozen' (failed while running, kept as evidence).

export const FAULTS = 3; // failed draws in a row before the active block is frozen
export const FREEZES = 2; // freezes in a row before the core stops switching and waits for the owner
export const CASES = 10; // remembered cases kept; the oldest is dropped
export const CASE_SIZE = 200_000; // characters of data one case may hold

export const LINES = 100; // log lines kept

const slotOf = (lib, slot) => {
  if (!Object.hasOwn(lib.slots, slot)) throw new Error(`Không có khe "${slot}".`);
  return lib.slots[slot];
};
const entryOf = (s, name) => {
  const entry = s.entries.find((e) => e.name === name);
  if (!entry) throw new Error(`Không có khối "${name}".`);
  return entry;
};
export const say = (lib, text) => { lib.log = [{ at: Date.now(), text }, ...lib.log].slice(0, LINES); };

export const empty = (slots) => ({ slots: Object.fromEntries(slots.map((slot) => [slot, { entries: [], faults: 0, freezes: 0, locked: false }])), memory: [], log: [] });

/** The text that fills each slot now: { slot: text }. An empty slot is left out. */
export const texts = (lib) =>
  Object.fromEntries(Object.entries(lib.slots).flatMap(([slot, s]) => s.entries.filter((e) => e.state === 'active').map((e) => [slot, e.text])));

const fails = async (check, t, data) => { try { await check(t, data); return null; } catch (err) { return err.message; } };

/** The gate. `check(texts, data?)` must throw if the app would not run with these blocks, on the live data or on the data given.
 * A candidate must also pass every remembered case of its slot. A refused block never enters the library. */
export async function admit(lib, slot, name, text, check) {
  const next = structuredClone(lib);
  const s = slotOf(next, slot);
  if (s.entries.some((e) => e.name === name)) throw new Error(`Khe "${slot}" đã có khối tên "${name}".`);
  await check({ ...texts(next), [slot]: text });
  for (const c of next.memory.filter((m) => m.slot === slot && m.state === 'kept')) {
    // A case the running block itself now fails on has gone stale: it no longer tells good from bad.
    if (texts(next)[slot] && await fails(check, texts(next), c.data)) {
      c.state = 'retired';
      say(next, `Ca nhớ từ "${c.from}" đã cũ: khối đang chạy cũng hỏng trên nó. Lõi cho nghỉ.`);
      continue;
    }
    const why = await fails(check, { ...texts(next), [slot]: text }, c.data);
    if (why) throw new Error(`Khối này hỏng ở một ca lõi đã nhớ từ "${c.from}": ${why}`);
  }
  s.entries.push({ name, text, state: s.entries.some((e) => e.state === 'active') ? 'standby' : 'active' });
  say(next, `Cổng nhận "${name}" vào khe "${slot}".`);
  return next;
}

/** The owner's choice: this block fills the slot, the one before it becomes the way back. */
export function use(lib, slot, name) {
  const next = structuredClone(lib);
  const s = slotOf(next, slot);
  const entry = entryOf(s, name);
  if (entry.state === 'frozen') throw new Error(`"${name}" đang đóng băng. Hãy rã đông trước.`);
  for (const e of s.entries) if (e.state === 'active') e.state = 'standby';
  entry.state = 'active';
  Object.assign(s, { faults: 0, freezes: 0, locked: false });
  say(next, `Chủ chọn "${name}" cho khe "${slot}".`);
  return next;
}

/** The owner's choice: a frozen block may be chosen again. This also lets the core switch by itself again. */
export function thaw(lib, slot, name) {
  const next = structuredClone(lib);
  const s = slotOf(next, slot);
  const entry = entryOf(s, name);
  if (entry.state !== 'frozen') throw new Error(`"${name}" không đóng băng.`);
  entry.state = 'standby';
  delete entry.why;
  Object.assign(s, { faults: 0, freezes: 0, locked: false });
  say(next, `Chủ rã đông "${name}" ở khe "${slot}".`);
  return next;
}

/** A block drew its page, or did its part in an action, without failing. */
export function healthy(lib, slot) {
  const s = slotOf(lib, slot);
  if (!s.faults && !s.freezes) return lib;
  const next = structuredClone(lib);
  Object.assign(next.slots[slot], { faults: 0, freezes: 0 });
  return next;
}

/** The reflex, with no AI. Returns { lib, did } where did is 'retry', 'switched', 'empty' or 'locked'. */
export function fault(lib, slot, why) {
  const next = structuredClone(lib);
  const s = slotOf(next, slot);
  const broken = s.entries.find((e) => e.state === 'active');
  if (!broken) return { lib, did: 'empty' };
  const frozen = broken.name;
  s.faults += 1;
  if (s.faults < FAULTS) return { lib: next, did: 'retry' };
  Object.assign(broken, { state: 'frozen', why });
  s.faults = 0;
  s.freezes += 1;
  say(next, `Khối "${broken.name}" lỗi ${FAULTS} lần liền (${why}). Lõi đóng băng nó.`);
  // Two blocks failing one after the other points to a cause outside the blocks, so stop and ask.
  if (s.freezes >= FREEZES) {
    s.locked = true;
    say(next, `Khe "${slot}" hỏng ${FREEZES} khối liền. Lõi dừng tự đổi và chờ chủ.`);
    return { lib: next, did: 'locked', frozen };
  }
  const spare = s.entries.find((e) => e.state === 'standby');
  if (!spare) {
    say(next, `Khe "${slot}" không còn khối dự phòng nên để trống.`);
    return { lib: next, did: 'empty', frozen };
  }
  spare.state = 'active';
  say(next, `Lõi chuyển khe "${slot}" sang "${spare.name}".`);
  return { lib: next, did: 'switched', frozen };
}

/** The memory gate. A failure becomes a remembered case only if it is checked: the frozen block fails on this data again,
 * and another approved block of the slot passes on it. Otherwise the cause may be the data, and the lesson would be wrong. */
export async function remember(lib, slot, from, why, data, check) {
  const next = structuredClone(lib);
  const s = slotOf(next, slot);
  const refuse = (reason) => { say(next, `Cổng trí nhớ không nhận ca từ "${from}": ${reason}.`); return next; };
  if (next.memory.some((m) => m.slot === slot && m.from === from && m.state === 'kept')) return refuse('đã có ca này');
  const base = texts(next);
  const failure = (on) => fails(check, { ...base, [slot]: entryOf(s, from).text }, on);
  const otherPasses = async (on) => {
    for (const e of s.entries) if (e.state !== 'frozen' && !(await fails(check, { ...base, [slot]: e.text }, on))) return true;
    return false;
  };
  const first = await failure(data);
  if (!first) return refuse('lỗi không lặp lại được');
  if (!(await otherPasses(data))) return refuse('không có khối nào khác chạy được trên dữ liệu này, nên nguyên nhân có thể ở ngoài khối');
  // Keep no more of the user's data than the lesson needs: leave out every slot without which the same failure still shows.
  let kept = data;
  for (const key of Object.keys(data)) {
    const { [key]: _, ...less } = kept;
    if (await failure(less) === first && await otherPasses(less)) kept = less;
  }
  if (JSON.stringify(kept).length > CASE_SIZE) return refuse('dữ liệu quá lớn');
  next.memory = [{ slot, from, why, data: structuredClone(kept), state: 'kept' }, ...next.memory].slice(0, CASES);
  say(next, `Cổng trí nhớ nhận ca từ "${from}". Khối mới của khe "${slot}" phải qua được ca này.`);
  return next;
}

/** The owner's choice: delete a remembered case. */
export function forget(lib, index) {
  const next = structuredClone(lib);
  const [gone] = next.memory.splice(index, 1);
  if (!gone) throw new Error('Không có ca này.');
  say(next, `Chủ xoá ca nhớ từ "${gone.from}".`);
  return next;
}
