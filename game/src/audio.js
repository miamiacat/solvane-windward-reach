// Procedural WebAudio synthesizer for chimes, keepsake sparkles, and footsteps.

const MASTER_LEVEL = 0.6;
const PENTATONIC_SEMITONES = [0, 2, 4, 7, 9];
const BASE_CHIME_HZ = 523.25; // C5

let audioCtx = null;
let masterGain = null;
let isMuted = false;

export function initAudio() {
  if (typeof window === 'undefined') return;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;

  if (!audioCtx) {
    audioCtx = new AudioCtor();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = isMuted ? 0 : MASTER_LEVEL;
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function ready() {
  return Boolean(audioCtx && masterGain && !isMuted && audioCtx.state !== 'closed');
}

function scheduleTone({ freq, endFreq, type, startOffset, attack, decay, peak }) {
  const start = audioCtx.currentTime + startOffset;
  const stop = start + attack + decay;

  const osc = audioCtx.createOscillator();
  const env = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), stop);
  }

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peak, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, stop);

  osc.connect(env);
  env.connect(masterGain);
  osc.start(start);
  osc.stop(stop + 0.02);
}

// Bright rising pentatonic chime triggered when rekindling a wind-relay.
export function playChime(step = 0) {
  if (!ready()) return;
  const idx = Math.max(0, Math.floor(step));
  const octave = Math.floor(idx / PENTATONIC_SEMITONES.length);
  const degree = idx % PENTATONIC_SEMITONES.length;
  const rootHz = BASE_CHIME_HZ * Math.pow(2, octave + PENTATONIC_SEMITONES[degree] / 12);

  scheduleTone({ freq: rootHz, type: 'triangle', startOffset: 0, attack: 0.015, decay: 1.05, peak: 0.24 });
  scheduleTone({ freq: rootHz * 2, type: 'sine', startOffset: 0.01, attack: 0.012, decay: 0.72, peak: 0.11 });
  scheduleTone({ freq: rootHz * 1.5, type: 'sine', startOffset: 0.085, attack: 0.015, decay: 0.85, peak: 0.13 });
}

// Crisp two-note sparkle played when picking up a keepsake.
export function playCollect() {
  if (!ready()) return;
  scheduleTone({ freq: 880, type: 'triangle', startOffset: 0, attack: 0.008, decay: 0.24, peak: 0.18 });
  scheduleTone({ freq: 1318.5, type: 'sine', startOffset: 0.075, attack: 0.008, decay: 0.34, peak: 0.2 });
}

// Soft low footstep thump with subtle random pitch variation.
export function playStep() {
  if (!ready()) return;
  const jitter = 0.88 + Math.random() * 0.24;
  scheduleTone({
    freq: 122 * jitter,
    endFreq: 52 * jitter,
    type: 'sine',
    startOffset: 0,
    attack: 0.005,
    decay: 0.065,
    peak: 0.055,
  });
}

// Flips mute state on the master gain node and returns true when now muted.
export function toggleMute() {
  isMuted = !isMuted;
  if (audioCtx && masterGain) {
    masterGain.gain.setTargetAtTime(isMuted ? 0 : MASTER_LEVEL, audioCtx.currentTime, 0.015);
  }
  return isMuted;
}
