// Keyboard and pointer input. Arrow keys and WASD step the gardener's cursor
// one plot at a time; number keys pick a seed, Q the watering can, E the
// harvest basket; Space or Enter uses the tool in hand, N sleeps until dawn,
// P pauses. One-shot presses are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// The pointer hovers plots and clicks use the tool, or press the sidebar's
// buttons; the caller turns client pixels into field coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SLEEP = 4;
export const ACTION_BUY = 8;
export const ACTION_RESTART = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SLEEP = new Set(['KeyN']);
const BUY = new Set(['KeyB']);
const RESTART = new Set(['KeyR']);
const TOOL_KEYS = {
  Digit1: 'sunpetal',
  Digit2: 'moonberry',
  Digit3: 'ember',
  Digit4: 'cloudmint',
  KeyQ: 'water',
  KeyE: 'harvest',
};

export function createInput(target, onStep) {
  let actions = 0;
  let toolRequest = null;
  let pointer = { x: -1, y: -1, inside: false };
  const clicks = [];

  function step(dx, dy) {
    if (typeof onStep === 'function') onStep(dx, dy);
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) step(0, -1);
    else if (DOWN.has(event.code)) step(0, 1);
    else if (LEFT.has(event.code)) step(-1, 0);
    else if (RIGHT.has(event.code)) step(1, 0);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SLEEP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SLEEP;
    } else if (BUY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUY;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (Object.prototype.hasOwnProperty.call(TOOL_KEYS, event.code)) {
      if (!event.repeat) toolRequest = TOOL_KEYS[event.code];
    } else return;
    event.preventDefault();
  });

  target.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY, inside: true };
  });
  target.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  target.addEventListener('pointerdown', (event) => {
    clicks.push({ x: event.clientX, y: event.clientY });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last tool key pressed since the last call, or null. */
    takeToolRequest() {
      const taken = toolRequest;
      toolRequest = null;
      return taken;
    },
    /** Pointer position in client pixels, and whether it is over the canvas. */
    pointer() {
      return pointer;
    },
    /** Clicks since the last call, in client pixels. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
