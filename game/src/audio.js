// Sound: every effect is synthesised with the Web Audio API, so the game
// ships no audio files. The synth starts lazily on the first user gesture
// (browsers block audio before one) and every call is guarded, so headless
// screenshots and muted tabs never throw.

let ctx = null;
let master = null;
let musicTimer = null;
let musicStep = 0;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

function noise(dur, vol, lowpass) {
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  } catch {
    // See tone(): audio never breaks the game.
  }
}

export const sfx = {
  shoot() { tone(880, 0.07, 'square', 0.05, 440); },
  hit() { tone(220, 0.05, 'triangle', 0.08, 140); },
  explode() { noise(0.28, 0.22, 900); tone(120, 0.25, 'sawtooth', 0.1, 40); },
  hurt() { tone(160, 0.3, 'sawtooth', 0.16, 60); noise(0.15, 0.12, 500); },
  shard() { tone(1320, 0.09, 'sine', 0.07, 1760); },
  dash() { noise(0.14, 0.1, 2400); },
  buy() { tone(523, 0.08, 'sine', 0.1); tone(784, 0.12, 'sine', 0.1); },
  denied() { tone(140, 0.15, 'square', 0.08, 110); },
  waveClear() { tone(523, 0.1, 'triangle', 0.1); tone(659, 0.1, 'triangle', 0.1); tone(784, 0.18, 'triangle', 0.12); },
  bossWarn() { tone(98, 0.5, 'sawtooth', 0.14, 65); tone(147, 0.5, 'sawtooth', 0.1, 98); },
  gameOver() { tone(392, 0.25, 'triangle', 0.12, 370); tone(311, 0.25, 'triangle', 0.12, 294); tone(233, 0.6, 'triangle', 0.12, 110); },
  relic() { tone(1046, 0.12, 'sine', 0.1); tone(1318, 0.12, 'sine', 0.1); tone(1568, 0.25, 'sine', 0.1); },
};

// A tiny bass pulse loop: two notes per bar, minor key, driven by setInterval
// so it costs nothing while the tab is in the background.
const BASSLINE = [55, 55, 65.4, 49, 55, 55, 82.4, 73.4];
export function startMusic() {
  if (musicTimer) return;
  ensureContext();
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const note = BASSLINE[musicStep % BASSLINE.length];
    musicStep += 1;
    tone(note, 0.22, 'triangle', 0.05);
    if (musicStep % 4 === 0) tone(note * 2, 0.1, 'sine', 0.03);
  }, 240);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
