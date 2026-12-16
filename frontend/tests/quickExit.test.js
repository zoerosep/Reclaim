import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXIT_URL, SHIFT_WINDOW_MS, createShiftCounter, leaveNow } from '../src/lib/quickExit.js';

// A fake clock, so the 5-second window can be tested without waiting.
function fakeTimers() {
  const timers = new Map();
  let next = 1;
  return {
    setTimer: (fn, ms) => { const id = next++; timers.set(id, { fn, ms }); return id; },
    clearTimer: id => timers.delete(id),
    fire: () => { for (const [id, { fn }] of [...timers]) { timers.delete(id); fn(); } },
    pending: () => timers.size,
  };
}
const shift = { key: 'Shift', shiftKey: false };
const letter = (key, shiftKey = false) => ({ key, shiftKey });

test('three Shift presses leave, with a countdown on the way', () => {
  const clock = fakeTimers();
  const progress = [];
  let left = 0;
  const onKeyUp = createShiftCounter({ onProgress: n => progress.push(n), onComplete: () => left++, ...clock });
  onKeyUp(shift); onKeyUp(shift);
  assert.equal(left, 0);
  onKeyUp(shift);
  assert.equal(left, 1);
  assert.deepEqual(progress, [1, 2]);
  assert.equal(clock.pending(), 0, 'the timer is cleared once it fires');
});

test('any other key in between starts the count again', () => {
  const clock = fakeTimers();
  let left = 0;
  const onKeyUp = createShiftCounter({ onComplete: () => left++, ...clock });
  onKeyUp(shift); onKeyUp(shift); onKeyUp(letter('a')); onKeyUp(shift); onKeyUp(shift);
  assert.equal(left, 0);
  onKeyUp(shift);
  assert.equal(left, 1);
});

test('typing capital letters never counts', () => {
  const clock = fakeTimers();
  let left = 0;
  const onKeyUp = createShiftCounter({ onComplete: () => left++, ...clock });
  // "ABC" typed with Shift held: each letter comes up with shiftKey set, then Shift comes up.
  for (const key of ['A', 'B', 'C']) { onKeyUp(letter(key, true)); onKeyUp(shift); }
  assert.equal(left, 0);
});

test('the count resets after 5 seconds', () => {
  const clock = fakeTimers();
  let left = 0, timedOut = 0;
  const onKeyUp = createShiftCounter({ onComplete: () => left++, onTimeout: () => timedOut++, ...clock });
  onKeyUp(shift); onKeyUp(shift);
  assert.equal(SHIFT_WINDOW_MS, 5000);
  clock.fire();
  assert.equal(timedOut, 1);
  onKeyUp(shift);
  assert.equal(left, 0);
});

test('leaving covers the page and replaces it with the exit page', () => {
  const appended = [];
  const doc = { createElement: () => ({ setAttribute() {}, className: '' }), body: { appendChild: el => appended.push(el) } };
  let replacedWith = null;
  const win = { location: { replace: url => { replacedWith = url; } } };
  leaveNow(doc, win);
  assert.equal(appended[0].className, 'leave-cover');
  assert.equal(replacedWith, EXIT_URL);
  assert.equal(EXIT_URL, 'https://www.google.com/search?q=new+amazon+prime+shows');
});
