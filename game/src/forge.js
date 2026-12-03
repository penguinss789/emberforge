// Emberforge's rules and state, with no drawing and no browser in it: the current
// word, the word being typed, the forged chain, the forge timer, sparks, the ember
// letter, and scoring. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createForge returns, except the small
// history list (bounded) and the feedback strings.
import {
  BEST_KEY,
  CHAIN_SHOWN,
  EMBER_POINTS,
  EMBERS,
  FIELD,
  FORGE_POINTS,
  FORGE_SECONDS,
  SPARKS,
  STREAK_EVERY,
  STREAK_POINTS,
} from './config.js';
import { WORDS, WORD_SET, letterPoints, neighborsOf } from './words.js';

export const EVENT_FORGED = 1;
export const EVENT_INVALID = 2;
export const EVENT_SPARK_LOST = 4;
export const EVENT_OVER = 8;

/** Start words: well-connected words, so the first forge is always findable. */
export const STARTERS = WORDS.filter((w) => neighborsOf(w).length >= 8);

function countDiffs(a, b) {
  let n = 0;
  for (let i = 0; i < 4; i += 1) if (a[i] !== b[i]) n += 1;
  return n;
}

export function createForge(random) {
  const embers = [];
  for (let i = 0; i < EMBERS; i += 1) {
    embers.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      speed: 12 + random() * 30,
      size: 1 + random() * 2.4,
      wobble: random() * Math.PI * 2,
    });
  }

  const state = {
    phase: 'title',
    current: 'FIRE',
    typed: '',
    history: [],
    score: 0,
    chain: 0,
    longest: 0,
    sparks: SPARKS,
    timeLeft: FORGE_SECONDS,
    ember: 'E',
    streak: 0,
    best: 0,
    feedback: '',
    feedbackKind: '',
    lastGain: 0,
    lastGainParts: '',
    lastChangedPos: -1,
    muted: false,
    embers,
    time: 0,
  };

  /** Pick the ember letter from a real neighbour, so the bonus is always reachable. */
  function pickEmber() {
    const neighbours = neighborsOf(state.current);
    if (neighbours.length === 0) {
      state.ember = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(random() * 26)];
      return;
    }
    const pick = neighbours[Math.floor(random() * neighbours.length)];
    for (let i = 0; i < 4; i += 1) {
      if (pick[i] !== state.current[i]) {
        state.ember = pick[i].toUpperCase();
        return;
      }
    }
    state.ember = pick[0].toUpperCase();
  }

  function reset() {
    state.current = STARTERS[Math.floor(random() * STARTERS.length)];
    state.typed = '';
    state.history = [];
    state.score = 0;
    state.chain = 0;
    state.longest = 0;
    state.sparks = SPARKS;
    state.timeLeft = FORGE_SECONDS;
    state.streak = 0;
    state.feedback = '';
    state.feedbackKind = '';
    state.lastGain = 0;
    state.lastGainParts = '';
    state.lastChangedPos = -1;
    state.phase = 'play';
    pickEmber();
  }

  function typeLetter(letter) {
    if (state.phase !== 'play') return;
    if (state.typed.length < 4) state.typed += letter;
  }

  function eraseLetter() {
    if (state.phase !== 'play') return;
    state.typed = state.typed.slice(0, -1);
  }

  /**
   * Try to forge the typed word. Returns an event flag. A failed forge costs no
   * spark — only the cooling timer does — but the feedback says exactly why.
   */
  function submit() {
    if (state.phase !== 'play') return 0;
    const word = state.typed.toLowerCase();
    if (word.length === 0) return 0;
    if (word.length !== 4) {
      state.feedback = 'Four letters — type a 4-letter word';
      state.feedbackKind = 'bad';
      return EVENT_INVALID;
    }
    if (word === state.current) {
      state.feedback = 'Change a letter — it must differ from ' + state.current.toUpperCase();
      state.feedbackKind = 'bad';
      return EVENT_INVALID;
    }
    const diffs = countDiffs(word, state.current);
    if (diffs !== 1) {
      state.feedback = `Change exactly ONE letter — ${word.toUpperCase()} changes ${diffs}`;
      state.feedbackKind = 'bad';
      return EVENT_INVALID;
    }
    if (!WORD_SET.has(word)) {
      state.feedback = `${word.toUpperCase()} is not in the forge's wordbook`;
      state.feedbackKind = 'bad';
      return EVENT_INVALID;
    }

    let changedPos = 0;
    for (let i = 0; i < 4; i += 1) if (word[i] !== state.current[i]) changedPos = i;
    const newLetter = word[changedPos];
    const rarity = letterPoints(newLetter);
    const hasEmber = word.includes(state.ember.toLowerCase());
    // Reforging a word already in the chain is allowed — the run never dead-ends —
    // but it scores nothing and breaks the streak, so ping-ponging two words
    // cannot farm points.
    const repeat = state.history.includes(word.toUpperCase());
    let gain = FORGE_POINTS + rarity + (hasEmber ? EMBER_POINTS : 0);
    const parts = [`forge +${FORGE_POINTS}`];
    if (rarity > 0) parts.push(`${newLetter.toUpperCase()} is rare +${rarity}`);
    if (hasEmber) parts.push(`ember ${state.ember} +${EMBER_POINTS}`);
    if (repeat) {
      gain = 0;
      parts.length = 0;
      parts.push('already in your chain — no points');
      state.streak = 0;
    } else {
      state.streak += 1;
      if (state.streak % STREAK_EVERY === 0) {
        gain += STREAK_POINTS;
        parts.push(`streak x${state.streak} +${STREAK_POINTS}`);
      }
    }
    state.score += gain;
    state.chain += 1;
    state.longest = Math.max(state.longest, state.chain);
    state.history.push(word.toUpperCase());
    if (state.history.length > CHAIN_SHOWN * 4) state.history.splice(0, state.history.length - CHAIN_SHOWN * 4);
    state.current = word;
    state.typed = '';
    state.timeLeft = FORGE_SECONDS;
    state.lastGain = gain;
    state.lastGainParts = parts.join(' · ');
    state.lastChangedPos = changedPos;
    state.feedback = repeat
      ? `${word.toUpperCase()} reforged — already in your chain, no points`
      : `+${gain} — ${word.toUpperCase()} forged!`;
    state.feedbackKind = 'good';
    pickEmber();
    return EVENT_FORGED;
  }

  function loseSpark() {
    state.sparks -= 1;
    state.streak = 0;
    state.typed = '';
    if (state.sparks <= 0) {
      state.phase = 'over';
      state.feedback = '';
      return EVENT_OVER;
    }
    state.timeLeft = FORGE_SECONDS;
    state.feedback = 'The metal cooled — a spark is lost';
    state.feedbackKind = 'bad';
    pickEmber();
    return EVENT_SPARK_LOST;
  }

  /** One fixed step. The timer only runs while playing; embers always drift. */
  function step(dt) {
    state.time += dt;
    for (const ember of embers) {
      ember.y -= ember.speed * dt;
      ember.wobble += dt * 2;
      ember.x += Math.sin(ember.wobble) * 8 * dt;
      if (ember.y < -4) {
        ember.y = FIELD.height + 4;
        ember.x = random() * FIELD.width;
      }
    }
    if (state.phase !== 'play') return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) return loseSpark();
    return 0;
  }

  function readBest() {
    try {
      return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest() {
    try {
      window.localStorage.setItem(BEST_KEY, String(state.best));
    } catch {
      // Storage can be off (private windows): the best then lasts this visit only.
    }
  }

  state.best = readBest();
  pickEmber();

  return {
    state,
    reset,
    submit,
    typeLetter,
    eraseLetter,
    step,
    /** Called when a run ends, so the best score is kept. */
    finish() {
      if (state.score > state.best) {
        state.best = state.score;
        saveBest();
      }
    },
  };
}
