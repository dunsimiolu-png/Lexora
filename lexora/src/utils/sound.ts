/**
 * Tiny synthesized sound effects via the Web Audio API — no asset files,
 * no network. Muted by default preference respected via localStorage
 * (`lexora:sound`). All calls are no-ops when audio is unavailable.
 */

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (localStorage.getItem('lexora:sound') === 'off') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  return ctx;
}

function tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.12, start = 0) {
  const c = context();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = gain;
  osc.connect(g).connect(c.destination);
  const t = c.currentTime + start;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.start(t);
  osc.stop(t + duration);
}

export function playClick() {
  tone(660, 0.06, 'square', 0.06);
}

export function playReveal() {
  tone(440, 0.08, 'sine', 0.1);
  tone(660, 0.1, 'sine', 0.1, 0.07);
}

export function playAgain() {
  tone(330, 0.12, 'sawtooth', 0.08);
}

export function playGood() {
  tone(523, 0.08, 'sine', 0.1);
  tone(659, 0.1, 'sine', 0.1, 0.07);
}

export function playEasy() {
  tone(523, 0.08, 'sine', 0.1);
  tone(659, 0.08, 'sine', 0.1, 0.07);
  tone(784, 0.12, 'sine', 0.1, 0.14);
}

export function playComplete() {
  tone(523, 0.1, 'sine', 0.1);
  tone(659, 0.1, 'sine', 0.1, 0.1);
  tone(784, 0.15, 'sine', 0.1, 0.2);
}

export function setSoundEnabled(enabled: boolean) {
  localStorage.setItem('lexora:sound', enabled ? 'on' : 'off');
}
