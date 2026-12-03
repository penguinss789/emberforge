// Every tuning number and colour for Emberforge, in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds the player gets to forge each new word before a spark is lost. */
export const FORGE_SECONDS = 15;

/** Sparks (lives) in a run: lose one each time the metal cools. */
export const SPARKS = 3;

/** Points for forging any valid new word. */
export const FORGE_POINTS = 10;

/** Bonus when the new word holds the ember letter. */
export const EMBER_POINTS = 15;

/** Bonus every 5th consecutive forge without the metal cooling. */
export const STREAK_POINTS = 25;
export const STREAK_EVERY = 5;

/** How many forged words the chain strip shows. */
export const CHAIN_SHOWN = 9;

/** Floating embers that drift up the forge backdrop. */
export const EMBERS = 42;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberforge.best';

export const PALETTE = {
  backdropTop: '#1a130e',
  backdropBottom: '#0d0a08',
  iron: '#2b2320',
  ironEdge: '#4a3b32',
  hotEdge: '#ff7a1a',
  ember: '#ffb347',
  emberDeep: '#ff5e1a',
  gold: '#f2c94c',
  text: '#f5ede3',
  muted: '#b8a894',
  dim: '#7d6f60',
  good: '#7dd87d',
  bad: '#ff6b5e',
  tile: '#33261d',
  tileEdge: '#6b4a2f',
  tileHot: '#ff8c2e',
  key: '#3a2d24',
  keyEdge: '#5d4836',
  panel: '#241a13',
  panelEdge: '#6b4a2f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
