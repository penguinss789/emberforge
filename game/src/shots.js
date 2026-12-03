// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh forge for a fixed number of steps, steered by a simple
// autopilot (always forge the best-scoring neighbour: ember first, then rare
// letters), so the frame is what a short game really looks like and the same seed
// always gives the same frame. The end scene's pilot lets the metal cool on
// purpose, so it reaches the game-over screen with a real chain behind it.
import { FORGE_SECONDS, STEP } from './config.js';
import { EVENT_FORGED, EVENT_OVER, EVENT_SPARK_LOST } from './forge.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { letterPoints, neighborsOf } from './words.js';

const START_SECONDS = 6;
const PLAY_FORGES = 6;
const END_FORGES = 4;

/** The autopilot's pick: the neighbour worth the most points right now, preferring
 * words it has not forged recently, so a scene shows a varied chain. */
export function autopilotPick(forge) {
  const state = forge.state;
  const neighbours = neighborsOf(state.current);
  if (neighbours.length === 0) return null;
  const recent = new Set(state.history.slice(-4).map((w) => w.toLowerCase()));
  const fresh = neighbours.filter((w) => !recent.has(w));
  const pool = fresh.length > 0 ? fresh : neighbours;
  let best = null;
  let bestGain = -1;
  for (const word of pool) {
    let changedPos = 0;
    for (let i = 0; i < 4; i += 1) if (word[i] !== state.current[i]) changedPos = i;
    const gain = 10 + letterPoints(word[changedPos]) + (word.includes(state.ember.toLowerCase()) ? 15 : 0);
    if (gain > bestGain) {
      bestGain = gain;
      best = word;
    }
  }
  return best;
}

/** Forge one word through the real rules: type it, then submit. */
function forgeWord(forge, word) {
  for (const letter of word.toUpperCase()) forge.typeLetter(letter);
  return forge.submit();
}

/** Run the world forward `seconds` of play time, in fixed steps. */
function runFor(forge, seconds) {
  let events = 0;
  for (let i = 0; i < seconds / STEP; i += 1) events |= forge.step(STEP);
  return events;
}

/**
 * Set `forge` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, forge) {
  forge.reset();
  if (name !== 'play' && name !== 'end') {
    runFor(forge, START_SECONDS);
    forge.state.phase = 'title';
    forge.state.current = 'FIRE';
    forge.state.typed = '';
    forge.state.feedback = '';
    return { screen: SCREEN_TITLE };
  }
  const target = name === 'end' ? END_FORGES : PLAY_FORGES;
  for (let forged = 0; forged < target; forged += 1) {
    const pick = autopilotPick(forge);
    if (!pick) break;
    runFor(forge, 1.5);
    if (forgeWord(forge, pick) !== EVENT_FORGED) break;
  }
  if (name === 'play') {
    // Mid-forge: a word half typed, the timer part-drained, the chain visible.
    runFor(forge, 6);
    const pick = autopilotPick(forge);
    if (pick) {
      forge.typeLetter(pick[0]);
      forge.typeLetter(pick[1]);
    }
    return { screen: SCREEN_PLAY };
  }
  // End: let the metal cool three times, with a short forge between coolings so
  // the chain on the game-over screen is a real one.
  for (let sparks = 0; sparks < 3; sparks += 1) {
    const events = runFor(forge, FORGE_SECONDS + 1);
    if (events & EVENT_OVER) break;
    if (events & EVENT_SPARK_LOST) {
      const pick = autopilotPick(forge);
      if (pick) {
        runFor(forge, 1);
        forgeWord(forge, pick);
      }
    }
  }
  forge.finish();
  return { screen: SCREEN_OVER };
}
