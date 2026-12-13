const takes = { key: 2, ticket: 3, page: 2, vinyl: 1 };
type Cue = keyof typeof takes;
type Voice = { source: AudioBufferSourceNode; gain: GainNode; releasing?: boolean };

let context: AudioContext | undefined;
const listeners = new Set<() => void>();
const voices = new Map<Cue, Voice>();
const buffers = new Map<Cue, { buffer: AudioBuffer; next: number }>();
let loading: AbortController | undefined;

async function load(ctx: AudioContext, signal: AbortSignal) {
  const cues = Object.keys(takes) as Cue[];
  await Promise.allSettled(
    cues.map(async (cue) => {
      const response = await fetch(`/sounds/${cue}.wav`, { signal });
      if (!response.ok || signal.aborted) return;
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (context === ctx) buffers.set(cue, { buffer, next: 0 });
    }),
  );
  if (context === ctx && !buffers.size) mute();
}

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
  loading?.abort();
  loading = undefined;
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
    loading = new AbortController();
    void load(ctx, loading.signal).catch(failed);
    changed();
  } catch {
    mute();
  }
}

function play(cue: Cue) {
  const ctx = context;
  if (!ctx || ctx.state !== 'running' || document.hidden) return;
  const replacing = voices.has(cue);
  if (replacing && cue !== 'ticket') return;
  try {
    const sample = buffers.get(cue);
    if (!sample) return;
    if (replacing) release(cue);
    const duration = sample.buffer.duration / takes[cue];
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = sample.buffer;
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
    source.start(replacing ? ctx.currentTime + 0.009 : 0, duration * sample.next, duration);
    sample.next = (sample.next + 1) % takes[cue];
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
