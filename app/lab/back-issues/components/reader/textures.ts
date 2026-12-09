'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  type WebGLRenderer,
} from 'three';

import { coverUrl } from '../../lib/cover';
import type { Issue } from '../../lib/data';

/** 1x1 placeholder in a CSS colour, so materials always have a map. */
export const solidTexture = (hex: string) => {
  const n = Number.parseInt(hex.replace('#', '').slice(0, 6), 16);
  const c = Number.isNaN(n) ? 0xf4f1ea : n;
  const data = new Uint8Array([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255]);
  const texture = new DataTexture(data, 1, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

/** Key for a texture request; a leading ~ mirrors it for the back of a leaf. */
export const texKey = (url: string, mirror = false) =>
  (mirror ? '~' : '') + url;

type Entry = {
  key: string;
  texture?: Texture;
  /** On the GPU: materials only ever see uploaded textures. */
  ready: boolean;
  failed: boolean;
  /** When it was asked for, ms. */
  at: number;
  /** GPU bytes once decoded. */
  bytes: number;
  abort: AbortController;
};

/**
 * One cache for every open: images are fetched and decoded off the main thread
 * (createImageBitmap, flipped for WebGL), then uploaded one per frame with
 * initTexture in idle time while nothing is animating, so no flight or flip ever waits on
 * a texture upload. Covers jump the queue, since the flight shows them.
 */
const cache = new Map<string, Entry>();
const queue: Entry[] = [];
const holders = new Map<symbol, Set<string>>();
const listeners = new Set<() => void>();
/**
 * GPU budget in bytes. Pages carry no mipmaps (they draw near 1:1) and drop
 * their decoded bitmap once uploaded, so this is close to the real cost.
 */
const budget = () =>
  window.matchMedia('(pointer: coarse)').matches ? 96e6 : 192e6;
const isCover = (key: string) => key.includes('/back-issues/cover/');
/** Zoom pages (1000px and up) go first once nothing holds them. */
const isWide = (key: string) => /\/full\/(\d{4,}),/.test(key);
const lowOf = (key: string) => key.replace(/\/full\/\d+,\//, '/full/400,/');
let renderer: WebGLRenderer | null = null;
let busy: () => boolean = () => false;
let scheduled = false;

/** Pages the open spread or its next turn shows; they upload ahead of the rest. */
let near = new Set<string>();
export const setNear = (keys: string[]) => {
  near = new Set(keys);
  if (queue.some(urgent)) pump();
};

const urgent = (entry: Entry) => isCover(entry.key) || near.has(entry.key);

const emit = () => listeners.forEach((listener) => listener());

const held = (key: string) => {
  for (const keys of holders.values()) if (keys.has(key)) return true;
  return false;
};

const drop = (entry: Entry) => {
  cache.delete(entry.key);
  entry.abort.abort();
  const at = queue.indexOf(entry);
  if (at >= 0) queue.splice(at, 1);
  entry.texture?.dispose();
  const image = entry.texture?.image as ImageBitmap | undefined;
  image?.close?.();
};

const evict = () => {
  let total = 0;
  for (const entry of cache.values()) total += entry.bytes;
  const limit = budget();
  if (total <= limit) return;
  for (const wide of [true, false])
    for (const entry of cache.values()) {
      if (total <= limit) return;
      if (held(entry.key) || isWide(entry.key) !== wide || !entry.bytes)
        continue;
      total -= entry.bytes;
      drop(entry);
    }
};

/** Requests nothing holds any more: stop them, so the pages wanted now go first. */
const abortStale = () => {
  for (const entry of cache.values())
    if (!entry.texture && !entry.failed && !held(entry.key)) drop(entry);
};

const step = () => {
  scheduled = false;
  if (!queue.length) return;
  const index = queue.findIndex(urgent);
  if (renderer && (index >= 0 || !busy())) {
    const [entry] = queue.splice(Math.max(0, index), 1);
    if (cache.get(entry.key) === entry && entry.texture) {
      if (!held(entry.key)) drop(entry);
      else {
        renderer.initTexture(entry.texture);
        entry.ready = true;
        if (!isCover(entry.key)) {
          const image = entry.texture.image as ImageBitmap;
          entry.texture.image = { width: image.width, height: image.height };
          image.close();
          const low = cache.get(lowOf(entry.key));
          if (low && low !== entry && !low.ready) drop(low);
        }
        emit();
      }
    }
  }
  pump();
};

/**
 * Covers upload on the next frame; pages wait for an idle period, so an
 * upload never lands inside a frame a flip or a key press needs.
 */
const pump = () => {
  if (scheduled || !queue.length) return;
  scheduled = true;
  if (queue.some(urgent) || typeof requestIdleCallback === 'undefined')
    requestAnimationFrame(step);
  else requestIdleCallback(step, { timeout: 250 });
};

/** Whether key is uploaded, so its 400px stand-in can be skipped. */
export const hasTexture = (key: string) => cache.get(key)?.ready === true;

/**
 * Whether the full page is decoded, or was asked for long enough ago that
 * a 400px stand-in would only race it: either way, skip the stand-in.
 */
export const isComing = (key: string) => {
  const entry = cache.get(key);
  return Boolean(
    entry &&
    !entry.failed &&
    (entry.texture || performance.now() - entry.at > 300),
  );
};

/** The persistent canvas hands over its renderer once it exists. */
export const setRenderer = (next: WebGLRenderer | null) => {
  renderer = next;
  pump();
};

/** The scene reports whether it is mid-flight or mid-flip. */
export const setBusy = (check: () => boolean) => {
  busy = check;
};

const decode = async (url: string, signal: AbortSignal) => {
  const response = await fetch(url, {
    mode: 'cors',
    credentials: 'omit',
    signal,
  });
  if (!response.ok) throw new Error(String(response.status));
  return createImageBitmap(await response.blob(), {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
  });
};

/** Start loading a texture if it is not cached; returns its cache entry. */
export const requestTexture = (key: string, anisotropy = 8) => {
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    if (cached.failed) {
      cached.failed = false;
    } else return cached;
  }
  const entry: Entry = cached ?? {
    key,
    ready: false,
    failed: false,
    at: performance.now(),
    bytes: 0,
    abort: new AbortController(),
  };
  if (cached) {
    entry.at = performance.now();
    entry.abort = new AbortController();
  }
  cache.set(key, entry);
  const mirror = key.startsWith('~');
  decode(mirror ? key.slice(1) : key, entry.abort.signal).then(
    (bitmap) => {
      if (cache.get(key) !== entry) {
        bitmap.close();
        return;
      }
      const texture = new Texture(bitmap);
      texture.flipY = false;
      texture.colorSpace = SRGBColorSpace;
      const mips = isCover(key);
      if (mips) texture.anisotropy = anisotropy;
      else {
        texture.generateMipmaps = false;
        texture.minFilter = LinearFilter;
      }
      entry.bytes = bitmap.width * bitmap.height * 4 * (mips ? 1.34 : 1);
      if (mirror) {
        texture.wrapS = RepeatWrapping;
        texture.repeat.x = -1;
        texture.offset.x = 1;
      } else {
        texture.wrapS = ClampToEdgeWrapping;
      }
      texture.needsUpdate = true;
      entry.texture = texture;
      queue.push(entry);
      pump();
    },
    () => {
      if (cache.get(key) !== entry) return;
      entry.failed = true;
      emit();
    },
  );
  evict();
  return entry;
};

const PRELOAD = Symbol('preload');
/** Hold keys outside any reader (the warm-up on Read intent), replacing the last set. */
export const holdAhead = (keys: string[]) => {
  holders.set(PRELOAD, new Set(keys));
  for (const key of keys) requestTexture(key);
};

/** The reader closed: keep only these (a reopen's cover and first spread) and free the rest. */
export const trimTo = (keys: string[]) => {
  const keep = new Set(keys);
  holders.set(PRELOAD, keep);
  for (const entry of cache.values()) if (!keep.has(entry.key)) drop(entry);
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The keys among these whose image would not load, joined with |. */
export const useFailed = (keys: string[]) => {
  const joined = keys.join('|');
  return useSyncExternalStore(
    subscribe,
    () =>
      joined
        ? joined
            .split('|')
            .filter((key) => cache.get(key)?.failed)
            .join('|')
        : '',
    () => '',
  );
};

/**
 * The uploaded textures among keys. Re-renders only when one of these keys
 * lands, and keeps them cached past unmount, so reopening an issue is instant.
 */
export const useTextures = (keys: string[], anisotropy = 8) => {
  const joined = keys.join('|');
  const [id] = useState(() => Symbol('textures'));

  useEffect(() => {
    const wanted = joined ? joined.split('|') : [];
    holders.set(id, new Set(wanted));
    abortStale();
    for (const key of wanted) requestTexture(key, anisotropy);
    evict();
  }, [joined, id, anisotropy]);
  useEffect(
    () => () => {
      holders.delete(id);
      evict();
    },
    [id],
  );

  const ready = useSyncExternalStore(
    subscribe,
    () =>
      joined
        .split('|')
        .filter((key) => cache.get(key)?.ready)
        .join('|'),
    () => '',
  );

  return useMemo(() => {
    const out = new Map<string, Texture>();
    for (const key of ready ? ready.split('|') : []) {
      const texture = cache.get(key)?.texture;
      if (texture) out.set(key, texture);
    }
    return out;
  }, [ready]);
};

const coverTexture = (image: HTMLImageElement) => {
  const texture = new Texture(image);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

/**
 * The 384w cover the issue page already shows, as a texture, so a click that
 * never hovered flies the cover instead of a flat colour until the 600w
 * decodes. It is in the HTTP cache, so it is usually complete at once.
 */
export const useCachedCover = (issue: Issue) => {
  const [image] = useState(() => {
    const next = new Image();
    next.src = coverUrl(issue.id, 384);
    return next;
  });
  const [texture, setTexture] = useState(() =>
    image.complete && image.naturalWidth ? coverTexture(image) : null,
  );
  useEffect(() => {
    if (texture) return;
    const onLoad = () => setTexture(coverTexture(image));
    image.addEventListener('load', onLoad);
    return () => image.removeEventListener('load', onLoad);
  }, [image, texture]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
};
