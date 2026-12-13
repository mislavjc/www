type Cue = 'key' | 'page' | 'vinyl';
type Voice = { source: AudioBufferSourceNode; gain: GainNode; releasing?: boolean };

function synth(ctx: AudioContext, cue: Cue) {
  const duration = cue === 'key' ? 0.046 : cue === 'page' ? 0.34 : 1.6;
  const rate = 24000;
  const buffer = ctx.createBuffer(1, duration * rate, rate);
  const samples = buffer.getChannelData(0);
  let low = 0;
  let mid = 0;
  let dust = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    low += 0.08 * (noise - low);
    mid += 0.5 * (noise - mid);
    const grain = mid - low;
    let value: number;
    if (cue === 'key') {
      const body = Math.sin(2 * Math.PI * 490 * t) + 0.44 * Math.sin(2 * Math.PI * 1220 * t);
      value = (0.048 * body + 0.081 * grain) * Math.exp(-128 * t);
      if (t > 0.022) value += 0.03 * grain * Math.exp(-230 * (t - 0.022));
    } else if (cue === 'page') {
      const lift = Math.exp(-(((t - 0.078) / 0.043) ** 2));
      const settle = Math.exp(-(((t - 0.225) / 0.058) ** 2));
      value = (0.027 * grain + 0.035 * low) * lift + (0.016 * grain + 0.058 * low) * settle;
      value *= 1 + 0.23 * Math.sin(290 * t + 650 * t * t);
    } else {
      if (Math.random() < 19 / rate) dust = 0.012 + 0.042 * Math.random();
      dust *= 0.965;
      value = 0.003 * low + (0.0018 + dust) * grain;
    }
    const fade = cue === 'vinyl' ? 0.09 : 0.004;
    samples[i] = value * Math.min(1, t / (cue === 'key' ? 0.001 : fade), (samples.length - 1 - i) / rate / fade);
  }
  return buffer;
}

let context: AudioContext | undefined;
const listeners = new Set<() => void>();
const voices = new Map<Cue, Voice>();
const buffers = new Map<Cue, AudioBuffer>();

function changed() {
  listeners.forEach((fn) => fn());
}

function release(cue: Cue) {
  const voice = voices.get(cue);
  if (!voice || voice.releasing) return;
  voice.releasing = true;
  const { source, gain } = voice;
  const now = source.context.currentTime;
  gain.gain.setValueAtTime(1, now);
  gain.gain.linearRampToValueAtTime(0, now + 0.008);
  source.stop(now + 0.009);
}

function onVisibility() {
  if (document.hidden) mute();
}
function onStateChange() {
  if (context && context.state !== 'running') mute();
}

function mute() {
  const ctx = context;
  if (!ctx) return;
  context = undefined;
  document.removeEventListener('visibilitychange', onVisibility);
  window.removeEventListener('pagehide', mute);
  ctx.removeEventListener('statechange', onStateChange);
  const fading = ctx.state === 'running' && voices.size > 0;
  for (const cue of voices.keys()) release(cue);
  voices.clear();
  buffers.clear();
  const close = () => {
    if (ctx.state !== 'closed') void ctx.close().catch(() => {});
  };
  if (fading) setTimeout(close, 32);
  else close();
  changed();
}

function toggle(event: Event) {
  if (context) return mute();
  if (
    !event.isTrusted ||
    event.type !== 'click' ||
    document.hidden ||
    (navigator.userActivation && !navigator.userActivation.isActive)
  ) {
    return;
  }
  try {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    context = ctx;
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', mute);
    const failed = () => {
      if (context === ctx) mute();
    };
    ctx.addEventListener('statechange', onStateChange);
    void ctx.resume().catch(failed);
    changed();
  } catch {
    mute();
  }
}

function play(cue: Cue) {
  const ctx = context;
  if (!ctx || ctx.state !== 'running' || document.hidden || voices.has(cue)) return;
  try {
    const buffer = buffers.get(cue) ?? synth(ctx, cue);
    buffers.set(cue, buffer);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 0.95 + Math.random() * 0.1;
    source.connect(gain).connect(ctx.destination);
    source.addEventListener(
      'ended',
      () => {
        if (voices.get(cue)?.source === source) voices.delete(cue);
        source.disconnect();
        gain.disconnect();
      },
      { once: true },
    );
    source.start();
    voices.set(cue, { source, gain });
  } catch {
    mute();
  }
}

export const roomSound = {
  enabled: () => !!context,
  subscribe(this: void, fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  toggle,
  mute,
  play,
  stopVinyl: () => release('vinyl'),
};
