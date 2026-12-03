/** A quiet paper rustle made from filtered noise, so no audio files ship. */
let context: AudioContext | null = null;
let enabled = true;
const rustles: { buffer: AudioBuffer; duration: number }[] = [];

export const setSound = (on: boolean) => {
  enabled = on;
};

const rustle = (ctx: AudioContext) => {
  const duration = 0.32 + Math.random() * 0.12;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.86 + white * 0.14;
    const x = i / length;
    const envelope = Math.min(1, x * 18) * Math.pow(1 - x, 2.4);
    const grain = Math.random() < 0.004 ? 2.5 : 1;
    data[i] = (white * 0.55 + last * 0.9) * envelope * grain;
  }
  return { buffer, duration };
};

let prepared = false;

/**
 * Opening an AudioContext is a long main-thread task. Run it right after a
 * flight starts, while the compositor carries the motion, then render one
 * rustle per idle callback so no landing, page turn or morph pays for it.
 */
export const prepareSound = () => {
  if (prepared || typeof window === 'undefined') return;
  prepared = true;
  const idle =
    window.requestIdleCallback ?? ((fn) => window.setTimeout(fn, 200));
  const next = () => {
    if (!context || rustles.length >= 4) return;
    rustles.push(rustle(context));
    idle(next, { timeout: 2000 });
  };
  window.setTimeout(() => {
    try {
      context ??= new AudioContext();
      idle(next, { timeout: 2000 });
    } catch {
      enabled = false;
    }
  }, 0);
};

export const paperSound = (strength = 1) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    context ??= new AudioContext();
    const ctx = context;
    if (ctx.state === 'suspended') void ctx.resume();
    const { buffer, duration } =
      rustles[Math.floor(Math.random() * rustles.length)] ?? rustle(ctx);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.7;
    band.frequency.setValueAtTime(900, ctx.currentTime);
    band.frequency.exponentialRampToValueAtTime(
      3200,
      ctx.currentTime + duration,
    );
    const gain = ctx.createGain();
    gain.gain.value = 0.05 * strength;
    source.connect(band).connect(gain).connect(ctx.destination);
    source.start();
  } catch {
    enabled = false;
  }
};
