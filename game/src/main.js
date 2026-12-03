// Boot and the one loop: input is read every frame, the forge advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The forge's own phase is the single source of truth for
// the screen: title, play, paused and game over.
//
// ?seed=N fixes the start word and the ember letters. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot. window.__game exposes the screen and
// the state for automated tests.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_FORGED, EVENT_INVALID, EVENT_OVER, EVENT_SPARK_LOST, createForge } from './forge.js';
import { ACTION_CONFIRM, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const forge = createForge(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** The handle automated tests use: the screen name and a plain copy of the state. */
window.__game = {
  screen() {
    return forge.state.phase;
  },
  keyRect(label) {
    return renderer.keyRect(label);
  },
  state() {
    const s = forge.state;
    return {
      phase: s.phase,
      current: s.current,
      typed: s.typed,
      history: [...s.history],
      score: s.score,
      chain: s.chain,
      longest: s.longest,
      sparks: s.sparks,
      timeLeft: Math.ceil(s.timeLeft),
      ember: s.ember,
      streak: s.streak,
      best: s.best,
      feedback: s.feedback,
      muted: audio.muted,
    };
  },
};

function runShot(name) {
  const scene = stageShot(name, forge);
  let painted = 0;
  function paint() {
    renderer.draw(forge.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.pick(x, y, forge.state.phase));
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each forge.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    forge.reset();
    forge.state.phase = SCREEN_PLAY;
    announce(`Playing. Forge a word from ${forge.state.current}. ${forge.state.sparks} sparks.`);
  }

  function endGame() {
    forge.finish();
    forge.state.phase = SCREEN_OVER;
    announce(`Game over. Score ${forge.state.score}. Best ${forge.state.best}.`);
  }

  function handleActions() {
    const phase = forge.state.phase;
    const actions = input.takeActions();
    for (const letter of input.takeLetters()) {
      if (phase === SCREEN_PLAY) forge.typeLetter(letter);
    }
    // Read the count once: calling takeBackspaces() in a loop condition would
    // consume it on the first check and erase only one letter a frame.
    const backspaces = input.takeBackspaces();
    for (let i = 0; i < backspaces; i += 1) {
      if (phase === SCREEN_PLAY) forge.eraseLetter();
    }
    for (let i = 0; i < input.takeMutes(); i += 1) {
      forge.state.muted = audio.toggleMute();
      announce(audio.muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      if (phase === SCREEN_TITLE || phase === SCREEN_OVER) {
        audio.click();
        startGame();
      } else if (phase === SCREEN_PLAY) {
        const events = forge.submit();
        if (events & EVENT_FORGED) {
          audio.forge();
          if (forge.state.lastGainParts.includes('ember')) audio.ember();
          announce(forge.state.feedback);
        } else if (events & EVENT_INVALID) {
          audio.invalid();
          announce(forge.state.feedback);
        }
      } else if (phase === SCREEN_PAUSED) {
        forge.state.phase = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    for (let i = 0; i < input.takePauses(); i += 1) {
      if (forge.state.phase === SCREEN_PLAY) {
        forge.state.phase = SCREEN_PAUSED;
        announce('Paused.');
      } else if (forge.state.phase === SCREEN_PAUSED) {
        forge.state.phase = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    const events = forge.step(STEP);
    if (events & EVENT_OVER) {
      audio.fanfare();
      endGame();
    } else if (events & EVENT_SPARK_LOST) {
      audio.sparkLost();
      announce(forge.state.feedback);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const phase = forge.state.phase;
    if (phase === SCREEN_TITLE || phase === SCREEN_PLAY) {
      while (accumulator >= STEP && (forge.state.phase === SCREEN_TITLE || forge.state.phase === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(forge.state, forge.state.phase);
  }

  // Leaving the tab pauses a running game rather than letting the metal cool unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && forge.state.phase === SCREEN_PLAY) {
      forge.state.phase = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberforge. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
