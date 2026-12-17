'use client';

let audio = null;
let output = null;
let lastRingAt = 0;

/** Small speakers and the ear are strongest between 2 and 3 kHz, so the alarm is heard across a busy kitchen. */
const HIGH_HZ = 2900;
const LOW_HZ = 2200;
const BEEP_SECONDS = 0.11;
const BEEPS_PER_BURST = 6;
const BURST_STARTS = [0, 0.95];
/** Same rhythm as the sound: buzz, pause, buzz (milliseconds). */
const VIBRATION = [650, 300, 650];

/** Browsers keep sound blocked until the first click on the page. */
export const isSoundBlocked = () => audio?.state === 'suspended';

function openAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;
  audio = new AudioCtx();
  // Lets the tones play near full volume without crackling
  output = audio.createDynamicsCompressor();
  output.threshold.value = -12;
  output.ratio.value = 12;
  output.connect(audio.destination);
  return true;
}

function beep(frequency, at) {
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.9, at + 0.008);
  volume.gain.setValueAtTime(0.9, at + BEEP_SECONDS - 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + BEEP_SECONDS);
  volume.connect(output);
  // The tone one octave lower gives the sharp one its body
  [[frequency, 'square', 0.6], [frequency / 2, 'sawtooth', 0.4]].forEach(([hz, type, level]) => {
    const tone = audio.createOscillator();
    const share = audio.createGain();
    tone.type = type;
    tone.frequency.value = hz;
    share.gain.value = level;
    tone.connect(share).connect(volume);
    tone.start(at);
    tone.stop(at + BEEP_SECONDS);
  });
}

/** One loud, high two-tone alarm with vibration, for an order that waits for an answer. Lasts about 1.6 seconds. */
export async function ringForOrder() {
  // The popup and the live update both report the same order: one alarm is enough.
  if (Date.now() - lastRingAt < 2500) return;
  lastRingAt = Date.now();
  navigator.vibrate?.(VIBRATION); // Android phones and tablets; other devices ignore it
  if (!audio && !openAudio()) return;
  if (audio.state === 'suspended') {
    // Stays pending without a click, so do not wait for it longer than a moment.
    await Promise.race([audio.resume(), new Promise((done) => setTimeout(done, 200))]).catch(() => {});
    if (audio.state === 'suspended') return;
  }
  const start = audio.currentTime + 0.02;
  BURST_STARTS.forEach((burst) => {
    for (let i = 0; i < BEEPS_PER_BURST; i += 1) beep(i % 2 ? LOW_HZ : HIGH_HZ, start + burst + i * BEEP_SECONDS);
  });
}

/** Stops the buzzing at once when the order is answered or muted. */
export const stopVibration = () => navigator.vibrate?.(0);
