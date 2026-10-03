/**
 * Tiny hook the create page can call on every toggle.
 * Stays inert until the diagnostics chunk arms it, which only happens for
 * `?tapdebug=1`. No listeners and no buffering before that.
 */

export type TapToggleNote = {
  seq: number;
  t: number;
  day: string;
  before: string[];
  after: string[];
};

type Listener = (note: TapToggleNote) => void;

let armed = false;
let seq = 0;
let lastSig = "";
let lastAt = 0;
const listeners = new Set<Listener>();
const buffer: TapToggleNote[] = [];

export function nextTapSeq(): number {
  seq += 1;
  return seq;
}

export function noteTapToggle(
  day: string,
  before: readonly string[],
  after: readonly string[],
): void {
  if (!armed) return;
  // Dev Strict Mode runs this updater twice with the same arrays. A real
  // second tap is later and has a different before/after pair.
  const now = performance.now();
  const sig = `${day}\0${before.join(",")}\0${after.join(",")}`;
  if (sig === lastSig && now - lastAt < 5) return;
  lastSig = sig;
  lastAt = now;
  const note: TapToggleNote = {
    seq: nextTapSeq(),
    t: Math.round(performance.now()),
    day,
    before: [...before],
    after: [...after],
  };
  if (listeners.size === 0) {
    buffer.push(note);
    return;
  }
  for (const listener of listeners) listener(note);
}

/** Called from the lazily loaded diagnostics module only. */
export function armTapDebug(): void {
  armed = true;
}

export function subscribeTapToggles(listener: Listener): () => void {
  armed = true;
  listeners.add(listener);
  const pending = buffer.splice(0, buffer.length);
  for (const note of pending) listener(note);
  return () => {
    listeners.delete(listener);
  };
}

export type TapDebugLine = {
  seq: number;
  t: number;
  line: string;
};

type LineListener = (note: TapDebugLine) => void;

const lineListeners = new Set<LineListener>();
const lineBuffer: TapDebugLine[] = [];

/**
 * Extra diagnostics line (`touch-toggle`, `click suppressed`).
 * Inert until the overlay module arms the bus, which only happens for `?tapdebug=1`.
 */
export function noteTapDebugLine(line: string): void {
  if (!armed) return;
  const note: TapDebugLine = {
    seq: nextTapSeq(),
    t: Math.round(performance.now()),
    line,
  };
  if (lineListeners.size === 0) {
    lineBuffer.push(note);
    return;
  }
  for (const listener of lineListeners) listener(note);
}

export function subscribeTapDebugLines(listener: LineListener): () => void {
  armed = true;
  lineListeners.add(listener);
  const pending = lineBuffer.splice(0, lineBuffer.length);
  for (const note of pending) listener(note);
  return () => {
    lineListeners.delete(listener);
  };
}
