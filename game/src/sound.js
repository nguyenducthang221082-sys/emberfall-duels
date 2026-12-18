// Tiny WebAudio synth — no audio files, everything is generated.
// Browsers require a user gesture first, so the context is created
// lazily on the first click or key press and failures stay silent.

let ctx = null;

function ensureContext() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, start, length, type, gainValue) {
  const audio = ensureContext();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime + start);
  gain.gain.setValueAtTime(gainValue, audio.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(audio.currentTime + start);
  osc.stop(audio.currentTime + start + length + 0.02);
}

export function playCardSound(element) {
  const base = { fire: 392, leaf: 330, tide: 294, stone: 196, rite: 523 }[element] || 330;
  tone(base, 0, 0.16, "triangle", 0.12);
  tone(base * 1.5, 0.05, 0.18, "sine", 0.08);
}

export function playBreakSound() {
  tone(880, 0, 0.12, "square", 0.05);
  tone(1175, 0.07, 0.22, "triangle", 0.1);
  tone(1568, 0.14, 0.3, "sine", 0.08);
}

export function playHurtSound() {
  tone(160, 0, 0.25, "sawtooth", 0.07);
  tone(110, 0.06, 0.3, "sawtooth", 0.05);
}

export function playEndSound(won) {
  const notes = won ? [523, 659, 784, 1047] : [392, 330, 262, 196];
  notes.forEach((freq, i) => tone(freq, i * 0.16, 0.4, "triangle", 0.1));
}
