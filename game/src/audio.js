// Procedural WebAudio: soft wind, relay chimes and collect sparkles. No audio files.
let ctx = null, master = null, muted = false;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    // Looping filtered noise as sea wind.
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = ctx.createGain(); gain.gain.value = 0.16;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(); lfo.start();
  } catch { ctx = null; }
}
function tone(freq, t0, dur, vol, type = 'sine') {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}
export function playChime(step = 0) {
  if (!ctx) return;
  const base = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5][Math.min(step, 6)];
  const t = ctx.currentTime;
  tone(base, t, 1.6, 0.22); tone(base * 1.5, t + 0.12, 1.8, 0.16); tone(base * 2, t + 0.24, 2.2, 0.12);
}
export function playCollect() {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(1174.7, t, 0.5, 0.14, 'triangle'); tone(1760, t + 0.08, 0.7, 0.1, 'triangle');
}
export function playStep() { if (ctx) tone(90 + Math.random() * 30, ctx.currentTime, 0.09, 0.035, 'triangle'); }
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
