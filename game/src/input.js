// Keyboard and pointer input. Letters type into the forge, Enter forges the word,
// Backspace erases, P pauses, M mutes, R restarts from the end screen. One-shot
// presses (start, forge, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. Pointer
// clicks are mapped to field coordinates and handed to the renderer's hit test,
// so the on-screen keyboard and the buttons work with a mouse.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;

// Pause and mute are toggles, so they count presses: two quick presses in one
// frame must toggle twice (back to where they started), not collapse into one.
let pausePresses = 0;
let mutePresses = 0;

// P, M and R are letters in this game, so they type; only Escape pauses, and the
// sound toggle is a button on the top bar (a click queues a mute press).
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['Escape']);

export function createInput(canvas, pick) {
  let actions = 0;
  const letters = [];
  let backspaces = 0;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Backspace') {
      if (!event.repeat) backspaces += 1;
      event.preventDefault();
      return;
    }
    if (event.code.startsWith('Key') && event.code.length === 4) {
      const letter = event.code[3];
      if (!event.repeat) letters.push(letter);
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) pausePresses += 1;
    } else {
      return;
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const x = (event.clientX - rect.left - (rect.width - FIELD.width * scale) / 2) / scale;
    const y = (event.clientY - rect.top - (rect.height - FIELD.height * scale) / 2) / scale;
    const hit = pick(x, y);
    if (!hit) return;
    if (hit.key) {
      if (hit.key === 'ENTER') actions |= ACTION_CONFIRM;
      else if (hit.key === 'BACK') backspaces += 1;
      else letters.push(hit.key);
    } else if (hit.button === 'sound') {
      mutePresses += 1;
    } else if (hit.button) {
      actions |= ACTION_CONFIRM;
    }
  });

  return {
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Pause presses since the last call (each one toggles). */
    takePauses() {
      const taken = pausePresses;
      pausePresses = 0;
      return taken;
    },
    /** Sound-button presses since the last call (each one toggles mute). */
    takeMutes() {
      const taken = mutePresses;
      mutePresses = 0;
      return taken;
    },
    /** Letters typed since the last call, in order. */
    takeLetters() {
      const taken = letters.splice(0, letters.length);
      return taken;
    },
    /** Backspaces pressed since the last call. */
    takeBackspaces() {
      const taken = backspaces;
      backspaces = 0;
      return taken;
    },
  };
}
