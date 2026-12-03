// Drawing only: the forge's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat shapes, canvas text for the HUD and the panels,
// and a drifting field of embers. Text that holds a number is rebuilt only when
// the number changes, so a frame allocates nothing.
import { CHAIN_SHOWN, FIELD, FONT, FORGE_SECONDS, PALETTE, SPARKS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** On-screen keyboard rows; ENTER forges, BACK erases. */
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const KEY = { width: 48, height: 54, gap: 7 };
const KEY_TOP = 492;
const ENTER_KEY = { label: 'ENTER', width: 96 };
const BACK_KEY = { label: '⌫', width: 72 };

const TILE = { width: 92, height: 104, gap: 12 };
const SLOT = { width: 76, height: 84, gap: 10 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function countDiffs(a, b) {
  let n = 0;
  for (let i = 0; i < 4; i += 1) if (a[i] !== b[i]) n += 1;
  return n;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const chainLabel = cachedLabel('CHAIN ');
  const timeLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  /** The keyboard's key rectangles, in field coordinates, for drawing and hit-testing. */
  function keyRects() {
    const rects = [];
    KEY_ROWS.forEach((row, rowIndex) => {
      const rowWidth = row.length * (KEY.width + KEY.gap) - KEY.gap;
      let x = (FIELD.width - rowWidth) / 2;
      if (rowIndex === 2) x += (ENTER_KEY.width + KEY.gap) / 2 - (BACK_KEY.width + KEY.gap) / 2;
      const y = KEY_TOP + rowIndex * (KEY.height + KEY.gap);
      for (let i = 0; i < row.length; i += 1) {
        rects.push({ key: row[i], x, y, width: KEY.width, height: KEY.height });
        x += KEY.width + KEY.gap;
      }
    });
    const y3 = KEY_TOP + 2 * (KEY.height + KEY.gap);
    const row3Width = 7 * (KEY.width + KEY.gap) - KEY.gap;
    const row3X = (FIELD.width - row3Width) / 2;
    rects.push({ key: 'ENTER', x: row3X - ENTER_KEY.width - KEY.gap, y: y3, width: ENTER_KEY.width, height: KEY.height });
    rects.push({ key: 'BACK', x: row3X + row3Width + KEY.gap, y: y3, width: BACK_KEY.width, height: KEY.height });
    return rects;
  }

  const START_BUTTON = { x: (FIELD.width - 260) / 2, y: 596, width: 260, height: 58 };
  const AGAIN_BUTTON = { x: (FIELD.width - 300) / 2, y: 592, width: 300, height: 58 };

  /** Map a field-coordinate click to a key or a button, or null. */
  function pick(x, y, screen) {
    if (screen !== SCREEN_TITLE) {
      const b = SOUND_BUTTON;
      if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return { button: 'sound' };
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      for (const rect of keyRects()) {
        if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) return { key: rect.key };
      }
      return null;
    }
    if (screen === SCREEN_TITLE) {
      const b = START_BUTTON;
      if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return { button: 'start' };
      return null;
    }
    if (screen === SCREEN_OVER) {
      const b = AGAIN_BUTTON;
      if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return { button: 'again' };
      return null;
    }
    return null;
  }

  function drawEmbers(state) {
    for (const ember of state.embers) {
      const flicker = 0.45 + 0.35 * Math.sin(state.time * 3 + ember.wobble);
      context.globalAlpha = flicker;
      context.fillStyle = ember.size > 2.2 ? PALETTE.emberDeep : PALETTE.ember;
      context.beginPath();
      context.arc(ember.x, ember.y, ember.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawBackdrop(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.backdropTop);
    grad.addColorStop(1, PALETTE.backdropBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawEmbers(state);
  }

  /** A small anvil silhouette, drawn from flat shapes. */
  function drawAnvil(cx, baseY, scale) {
    context.fillStyle = PALETTE.iron;
    context.strokeStyle = PALETTE.hotEdge;
    context.lineWidth = 2 * scale;
    context.beginPath();
    context.moveTo(cx - 95 * scale, baseY - 52 * scale);
    context.lineTo(cx + 95 * scale, baseY - 52 * scale);
    context.lineTo(cx + 78 * scale, baseY - 30 * scale);
    context.lineTo(cx + 34 * scale, baseY - 30 * scale);
    context.lineTo(cx + 26 * scale, baseY - 8 * scale);
    context.lineTo(cx + 44 * scale, baseY);
    context.lineTo(cx - 44 * scale, baseY);
    context.lineTo(cx - 26 * scale, baseY - 8 * scale);
    context.lineTo(cx - 34 * scale, baseY - 30 * scale);
    context.lineTo(cx - 78 * scale, baseY - 30 * scale);
    context.closePath();
    context.fill();
    context.stroke();
  }

  function drawFlame(x, y, size, lit) {
    context.beginPath();
    context.moveTo(x, y - size);
    context.quadraticCurveTo(x + size * 0.85, y - size * 0.2, x + size * 0.4, y + size * 0.55);
    context.quadraticCurveTo(x, y + size * 0.9, x - size * 0.4, y + size * 0.55);
    context.quadraticCurveTo(x - size * 0.85, y - size * 0.2, x, y - size);
    context.closePath();
    if (lit) {
      context.fillStyle = PALETTE.emberDeep;
      context.fill();
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.arc(x, y + size * 0.25, size * 0.32, 0, Math.PI * 2);
      context.fill();
    } else {
      context.strokeStyle = PALETTE.dim;
      context.lineWidth = 2;
      context.stroke();
    }
  }

  const SOUND_BUTTON = { x: 216, y: 10, width: 92, height: 32 };

  function drawTopBar(state) {
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(0, 0, FIELD.width, 52);
    text('EMBERFORGE', 24, 36, 26, PALETTE.ember, 'left', '700');
    context.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(SOUND_BUTTON.x, SOUND_BUTTON.y, SOUND_BUTTON.width, SOUND_BUTTON.height, 8);
    context.fill();
    context.strokeStyle = PALETTE.keyEdge;
    context.lineWidth = 1;
    context.stroke();
    text(state.muted ? '♪ MUTED' : '♪ SOUND', SOUND_BUTTON.x + SOUND_BUTTON.width / 2, SOUND_BUTTON.y + 22, 15, state.muted ? PALETTE.dim : PALETTE.text, 'center', '700');
    text(scoreLabel(state.score), FIELD.width / 2, 36, 26, PALETTE.text, 'center', '700');
    text(bestLabel(state.best), FIELD.width - 260, 36, 22, PALETTE.muted, 'right');
    text('SPARKS', FIELD.width - 160, 36, 16, PALETTE.muted, 'right');
    for (let i = 0; i < SPARKS; i += 1) {
      drawFlame(FIELD.width - 140 + i * 34, 30, 13, i < state.sparks);
    }
  }

  function drawWordTiles(word, y, size, hotPos) {
    const total = 4 * TILE.width + 3 * TILE.gap;
    let x = (FIELD.width - total) / 2;
    for (let i = 0; i < 4; i += 1) {
      const hot = i === hotPos;
      context.fillStyle = PALETTE.tile;
      roundRect(x, y, TILE.width, TILE.height, 10);
      context.fill();
      context.strokeStyle = hot ? PALETTE.tileHot : PALETTE.tileEdge;
      context.lineWidth = hot ? 4 : 2;
      context.stroke();
      if (hot) {
        context.shadowColor = PALETTE.hotEdge;
        context.shadowBlur = 18;
        context.strokeStyle = PALETTE.tileHot;
        context.lineWidth = 3;
        context.stroke();
        context.shadowBlur = 0;
      }
      text(word[i], x + TILE.width / 2, y + 76, size, hot ? PALETTE.ember : PALETTE.text, 'center', '700');
      x += TILE.width + TILE.gap;
    }
  }

  function drawTypedSlots(state) {
    const total = 4 * SLOT.width + 3 * SLOT.gap;
    let x = (FIELD.width - total) / 2;
    const y = 184;
    for (let i = 0; i < 4; i += 1) {
      const letter = state.typed[i];
      context.fillStyle = 'rgba(0,0,0,0.25)';
      roundRect(x, y, SLOT.width, SLOT.height, 8);
      context.fill();
      context.setLineDash(letter ? [] : [6, 5]);
      context.strokeStyle = letter ? PALETTE.ember : PALETTE.dim;
      context.lineWidth = 2;
      context.stroke();
      context.setLineDash([]);
      if (letter) text(letter, x + SLOT.width / 2, y + 60, 52, PALETTE.text, 'center', '700');
      x += SLOT.width + SLOT.gap;
    }
    // Live feedback on the rule itself: how many letters the typed word changes.
    if (state.typed.length > 0) {
      const typed = state.typed.padEnd(4, '·').toLowerCase();
      const diffs = state.typed.length === 4 ? countDiffs(typed, state.current) : -1;
      if (diffs === 1) text(`${state.current.toUpperCase()} → ${state.typed} · one letter changed ✓`, FIELD.width / 2, y + SLOT.height + 26, 20, PALETTE.good, 'center');
      else if (diffs > 1) text(`${state.current.toUpperCase()} → ${state.typed} · ${diffs} letters changed — change exactly one`, FIELD.width / 2, y + SLOT.height + 26, 20, PALETTE.bad, 'center');
      else text('Keep typing — four letters, then ENTER to forge', FIELD.width / 2, y + SLOT.height + 26, 20, PALETTE.muted, 'center');
    } else {
      text(`Change ONE letter of ${state.current.toUpperCase()} to forge a new word`, FIELD.width / 2, y + SLOT.height + 26, 20, PALETTE.muted, 'center');
    }
  }

  function drawFeedback(state) {
    if (!state.feedback) return;
    const color = state.feedbackKind === 'good' ? PALETTE.good : state.feedbackKind === 'bad' ? PALETTE.bad : PALETTE.muted;
    text(state.feedback, FIELD.width / 2, 320, 26, color, 'center', '700');
    if (state.feedbackKind === 'good' && state.lastGainParts) {
      text(state.lastGainParts, FIELD.width / 2, 346, 19, PALETTE.muted, 'center');
    }
  }

  function drawEmberAndTimer(state) {
    // Ember letter badge, left of centre; timer bar beneath it, full width.
    const badgeY = 362;
    text('EMBER LETTER', FIELD.width / 2 - 130, badgeY + 24, 18, PALETTE.muted, 'right');
    context.fillStyle = PALETTE.tile;
    roundRect(FIELD.width / 2 - 116, badgeY, 44, 44, 8);
    context.fill();
    context.strokeStyle = PALETTE.hotEdge;
    context.lineWidth = 3;
    context.stroke();
    context.shadowColor = PALETTE.hotEdge;
    context.shadowBlur = 14;
    context.stroke();
    context.shadowBlur = 0;
    text(state.ember, FIELD.width / 2 - 94, badgeY + 34, 30, PALETTE.ember, 'center', '700');
    text(`forge it into your word for +15`, FIELD.width / 2 - 62, badgeY + 24, 18, PALETTE.text, 'left');
    text(`STREAK ${state.streak}`, FIELD.width - 24, badgeY + 24, 18, state.streak >= 3 ? PALETTE.gold : PALETTE.muted, 'right', '700');

    const barX = 260;
    const barW = FIELD.width - 520;
    const barY = 418;
    const frac = Math.max(0, state.timeLeft / FORGE_SECONDS);
    context.fillStyle = 'rgba(0,0,0,0.4)';
    roundRect(barX, barY, barW, 16, 8);
    context.fill();
    context.fillStyle = frac > 0.33 ? PALETTE.ember : PALETTE.bad;
    if (frac > 0) {
      roundRect(barX, barY, Math.max(16, barW * frac), 16, 8);
      context.fill();
    }
    text(timeLabel(Math.ceil(state.timeLeft)) + 's', barX + barW + 12, barY + 14, 18, frac > 0.33 ? PALETTE.text : PALETTE.bad, 'left', '700');
    text('THE METAL COOLS', barX - 12, barY + 14, 16, PALETTE.muted, 'right');
  }

  function drawChain(state) {
    const y = 446;
    text('THE CHAIN', 24, y + 22, 16, PALETTE.muted, 'left', '700');
    const shown = state.history.slice(-CHAIN_SHOWN);
    if (shown.length === 0) {
      text('No words forged yet — the chain starts with your first forge.', 150, y + 22, 18, PALETTE.dim, 'left');
      return;
    }
    let x = 150;
    for (const word of shown) {
      const w = 84;
      context.fillStyle = PALETTE.iron;
      roundRect(x, y, w, 34, 8);
      context.fill();
      context.strokeStyle = PALETTE.ironEdge;
      context.lineWidth = 1;
      context.stroke();
      text(word, x + w / 2, y + 24, 19, PALETTE.text, 'center', '700');
      x += w + 8;
    }
    text(chainLabel(state.chain), FIELD.width - 24, y + 22, 18, PALETTE.text, 'right', '700');
  }

  function drawKeyboard(state) {
    for (const rect of keyRects()) {
      const pressed = state.typed.includes(rect.key) && rect.key.length === 1;
      context.fillStyle = pressed ? PALETTE.tile : PALETTE.key;
      roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      context.strokeStyle = PALETTE.keyEdge;
      context.lineWidth = 1;
      context.stroke();
      const label = rect.key === 'BACK' ? '⌫' : rect.key;
      text(label, rect.x + rect.width / 2, rect.y + 36, rect.key === 'ENTER' ? 18 : 24, PALETTE.text, 'center', '700');
    }
    text('Type A–Z · ENTER forges · BACKSPACE erases · ESC pauses · click ♪ to mute', FIELD.width / 2, KEY_TOP + 3 * (KEY.height + KEY.gap) + 6, 16, PALETTE.dim, 'center');
  }

  function drawPanel(title, lines, prompt, promptColor, atY, extraHeight = 0) {
    const width = 920;
    const height = 92 + lines.length * 28 + 44 + extraHeight;
    const x = (FIELD.width - width) / 2;
    const y = atY === undefined ? (FIELD.height - height) / 2 : atY;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 52, 40, PALETTE.text, 'center', '700');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 92 + i * 28, 20, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 20, 22, promptColor, 'center', '700');
    return { x, y, width, height };
  }

  const TITLE_LINES = [
    'THE TWIST: reforge a word by changing exactly ONE letter.',
    'FIRE → FARE → MARE — every step must be a real word.',
    '15 seconds per forge. Cool metal costs a spark; three sparks end the run.',
    'Forge the EMBER letter in for +15. Rare letters (J Q X Z) pay +8.',
    'Every 5th forge in a row earns a +25 masterwork bonus.',
    'Type A–Z · ENTER forges · BACKSPACE erases · ESC pauses · click the keys too.',
  ];

  function drawTitle(state) {
    text('EMBERFORGE', FIELD.width / 2, 74, 68, PALETTE.ember, 'center', '800');
    text('A word-forging game — one letter at a time', FIELD.width / 2, 106, 23, PALETTE.text, 'center');
    // Demo strip: FIRE reforged into FARE, one letter changed.
    const demoY = 132;
    const mini = { width: 56, height: 64, gap: 8 };
    const groupW = 4 * mini.width + 3 * mini.gap;
    const gapW = 56;
    const startX = (FIELD.width - (2 * groupW + gapW)) / 2;
    for (const [word, gx] of [['FIRE', startX], ['FARE', startX + groupW + gapW]]) {
      let x = gx;
      for (let i = 0; i < 4; i += 1) {
        const hot = word === 'FARE' && i === 1;
        context.fillStyle = PALETTE.tile;
        roundRect(x, demoY, mini.width, mini.height, 8);
        context.fill();
        context.strokeStyle = hot ? PALETTE.tileHot : PALETTE.tileEdge;
        context.lineWidth = hot ? 3 : 2;
        context.stroke();
        text(word[i], x + mini.width / 2, demoY + 46, 40, hot ? PALETTE.ember : PALETTE.text, 'center', '700');
        x += mini.width + mini.gap;
      }
    }
    text('→', startX + groupW + gapW / 2, demoY + 46, 36, PALETTE.gold, 'center', '700');
    text('change one letter', FIELD.width / 2, demoY + mini.height + 24, 17, PALETTE.dim, 'center');
    drawAnvil(FIELD.width / 2, 292, 0.62);
    const panelY = 306;
    drawPanel('HOW TO PLAY', TITLE_LINES, 'Press SPACE or click START', PALETTE.gold, panelY);
    const buttonY = panelY + 92 + TITLE_LINES.length * 28 + 44 + 14;
    context.fillStyle = PALETTE.hotEdge;
    roundRect(START_BUTTON.x, buttonY, START_BUTTON.width, 52, 10);
    context.fill();
    text('START FORGING', FIELD.width / 2, buttonY + 35, 24, '#1a0e04', 'center', '800');
    START_BUTTON.y = buttonY;
    START_BUTTON.height = 52;
  }

  function drawOver(state) {
    const extra = state.history.length > 0 ? 116 : 0;
    const lines = [`Score ${state.score}  ·  Chain ${state.chain}  ·  Best ${state.best}`];
    const panel = drawPanel('THE FORGE COOLS', lines, 'Press SPACE or click FORGE AGAIN', PALETTE.gold, undefined, extra);
    if (state.history.length > 0) {
      text('Your chain:', FIELD.width / 2, panel.y + 128, 19, PALETTE.muted, 'center');
      // The forged chain, wrapped (at most 3 lines of 7 words).
      const shown = state.history.slice(0, 21);
      const maxPerLine = 7;
      let lineIndex = 0;
      for (let i = 0; i < shown.length; i += maxPerLine) {
        const chunk = shown.slice(i, i + maxPerLine).join(' → ');
        text(chunk, FIELD.width / 2, panel.y + 156 + lineIndex * 24, 19, PALETTE.text, 'center');
        lineIndex += 1;
      }
      if (state.history.length > shown.length) {
        text(`… and ${state.history.length - shown.length} more`, FIELD.width / 2, panel.y + 156 + lineIndex * 24, 19, PALETTE.dim, 'center');
      }
    } else {
      text('No words forged this run.', FIELD.width / 2, panel.y + 128, 19, PALETTE.muted, 'center');
    }
    context.fillStyle = PALETTE.hotEdge;
    roundRect(AGAIN_BUTTON.x, AGAIN_BUTTON.y, AGAIN_BUTTON.width, AGAIN_BUTTON.height, 10);
    context.fill();
    text('FORGE AGAIN', FIELD.width / 2, AGAIN_BUTTON.y + 38, 24, '#1a0e04', 'center', '800');
  }

  /** Paint one frame: the backdrop, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdropBottom;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    drawTopBar(state);
    if (screen === SCREEN_OVER) {
      drawOver(state);
      return;
    }
    drawWordTiles(state.current, 68, 64, state.lastChangedPos);
    drawTypedSlots(state);
    drawFeedback(state);
    drawEmberAndTimer(state);
    drawChain(state);
    drawKeyboard(state);
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(0,0,0,0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('PAUSED', ['The forge waits for you.'], 'Press ESC to resume', PALETTE.gold);
    }
  }

  /** The rectangle of an on-screen key, for automated tests. */
  function keyRect(label) {
    for (const rect of keyRects()) if (rect.key === label) return rect;
    return null;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, pick, keyRect };
}
