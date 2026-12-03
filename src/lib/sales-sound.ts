// Synthesized "cha-ching" cash-register sound via Web Audio API.
// No audio asset needed; works inside the PWA. Browsers require a user gesture
// before audio can play, so call unlockSalesSound() once on first interaction.

let audioCtx: AudioContext | null = null;
let unlocked = false;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  return audioCtx;
}

export function unlockSalesSound() {
  if (unlocked) return;
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  unlocked = true;
}

function chime(ctx: AudioContext, startTime: number, freq: number, duration: number, peak: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

export function playCashRegister() {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  // "cha" — short bright double ding
  chime(ctx, now, 880, 0.13, 0.25);
  chime(ctx, now, 1320, 0.13, 0.14);
  // "ching" — slightly later, higher, with a longer ring
  chime(ctx, now + 0.11, 1175, 0.55, 0.3);
  chime(ctx, now + 0.11, 1760, 0.55, 0.16);
}

// Spoken "Sky!" via the browser's speech synthesis (no audio asset).
// It speaks rather than truly sings, but reads the brand enthusiastically.
export function speakSky() {
  if (typeof window === "undefined") return;
  const synth = window.speechSynthesis;
  if (!synth) return;
  try {
    synth.cancel();
    const utter = new SpeechSynthesisUtterance("Sky!");
    utter.lang = "en-US"; // pronounce "Sky" like the brand
    utter.rate = 0.85;
    utter.pitch = 1.5; // higher = more excited
    utter.volume = 1;
    const voices = synth.getVoices();
    const en = voices.find((v) => /en[-_]US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
    if (en) utter.voice = en;
    synth.speak(utter);
  } catch {
    /* speech synthesis not available — chime already played */
  }
}

// Full sale alert: cash-register chime followed by the spoken "Sky!".
export function playSaleAlert() {
  playCashRegister();
  setTimeout(() => speakSky(), 350);
}
