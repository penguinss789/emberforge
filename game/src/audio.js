// Sound, synthesised with WebAudio: no audio files, nothing to load. A metallic
// clink when a word is forged, a bright chime when the ember letter lands, a low
// thud for a rejected word, a falling tone when a spark is lost, and a short
// fanfare when the run ends. Everything is guarded, so a browser without audio
// (or a muted tab) simply stays silent. M toggles mute.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const t = ctx.currentTime + when;
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(gain, t + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  function clink() {
    tone(1567, 0.18, 'triangle', 0.16);
    tone(2093, 0.12, 'sine', 0.1, 0.02);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    forge() {
      clink();
    },
    ember() {
      tone(1046, 0.14, 'sine', 0.12);
      tone(1567, 0.2, 'sine', 0.1, 0.07);
    },
    invalid() {
      tone(140, 0.16, 'sine', 0.18);
    },
    sparkLost() {
      tone(392, 0.25, 'sawtooth', 0.08);
      tone(262, 0.35, 'sawtooth', 0.08, 0.18);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.28, 'triangle', 0.12, i * 0.12));
    },
    click() {
      tone(880, 0.05, 'square', 0.05);
    },
  };
}
