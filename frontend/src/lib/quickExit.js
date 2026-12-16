/**
 * "Leave quickly": a fast way out of Reclaim, based on the GOV.UK Design System's
 * "Exit this page" component (https://design-system.service.gov.uk/components/exit-this-page/).
 *
 * - The button and the hidden skip link cover the page at once, then replace the current
 *   page with an everyday Google search.
 * - Pressing Shift three times within 5 seconds does the same. Any other key in between
 *   resets the count, so typing capital letters never triggers it.
 *
 * It cannot erase browser history: GOV.UK tried and found that impossible to do reliably.
 * The Search Tips page tells people this.
 */

/** Where "Leave quickly" goes: an everyday Google search, chosen by the team. */
export const EXIT_URL = 'https://www.google.com/search?q=new+amazon+prime+shows';

/** Shift presses needed, and the time allowed for them. */
export const SHIFT_PRESSES_TO_LEAVE = 3;
export const SHIFT_WINDOW_MS = 5000;

/**
 * Counts Shift presses on keyup, the way GOV.UK's component does.
 * A press counts only when the key before it was not pressed together with Shift.
 * Any other key resets the count.
 *
 * Returns a handler for keyup events. It calls the callbacks with these values:
 *   onProgress(pressesSoFar), onTimeout(), onComplete().
 */
export function createShiftCounter({ onProgress, onTimeout, onComplete, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let count = 0;
  let timer = null;
  let lastKeyWasModified = false;

  function reset() {
    if (timer !== null) clearTimer(timer);
    timer = null;
    count = 0;
  }

  function handleKeyUp(event) {
    if (event.isComposing) return;
    if (event.key === 'Shift' && !lastKeyWasModified) {
      count += 1;
      if (count === 1) {
        timer = setTimer(() => {
          timer = null;
          count = 0;
          onTimeout?.();
        }, SHIFT_WINDOW_MS);
      }
      if (count >= SHIFT_PRESSES_TO_LEAVE) {
        reset();
        onComplete?.();
      } else {
        onProgress?.(count);
      }
    } else if (event.key !== 'Shift' && timer !== null) {
      reset();
    }
    lastKeyWasModified = Boolean(event.shiftKey);
  }

  handleKeyUp.reset = reset;
  return handleKeyUp;
}

/**
 * Covers the whole page straight away, then opens the exit page in place of this one.
 * location.replace means the browser's Back button does not return to this exact page,
 * although earlier Reclaim pages can still be in the history.
 */
export function leaveNow(doc = document, win = window) {
  try {
    const cover = doc.createElement('div');
    cover.className = 'leave-cover';
    cover.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(cover);
  } catch { /* still leave even if the page cannot be covered */ }
  win.location.replace(EXIT_URL);
}
