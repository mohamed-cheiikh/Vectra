/**
 * Audio feedback engine — synthesized tones via AudioContext.
 * No asset files required; all sounds are generated programmatically.
 * Calls are wrapped in try/catch because AudioContext may be blocked
 * before the first user gesture.
 */

let _ctx = null;

function getCtx() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!_ctx || _ctx.state === 'closed') _ctx = new Ctx();
    if (_ctx.state === 'suspended') _ctx.resume();
    return _ctx;
  } catch (_) { return null; }
}

function playTone(frequency, duration, type = 'sine', gainPeak = 0.25) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration + 0.02);
  } catch (_) {}
}

function playSuccess() {
  // Bright ascending two-note chime
  playTone(660, 0.14, 'sine', 0.22);
  setTimeout(() => playTone(880, 0.18, 'sine', 0.20), 100);
}

function playError() {
  // Low descending buzz
  playTone(220, 0.22, 'sawtooth', 0.18);
  setTimeout(() => playTone(180, 0.18, 'sawtooth', 0.12), 80);
}

function playXP() {
  // Quick ascending arpeggio: C5 → E5 → G5
  const notes = [523, 659, 784];
  notes.forEach((freq, i) => setTimeout(() => playTone(freq, 0.10, 'sine', 0.18), i * 90));
}

function playStreak() {
  // Warm success chord
  playTone(440, 0.20, 'sine', 0.15);
  setTimeout(() => playTone(554, 0.20, 'sine', 0.12), 20);
  setTimeout(() => playTone(659, 0.25, 'sine', 0.10), 40);
}

export const audio = { playSuccess, playError, playXP, playStreak };
