'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  DataTexture,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  type WebGLRenderer,
} from 'three';

import { atlasUrl } from '../../lib/atlas-files';
import { ATLAS, findIssue, type Issue } from '../../lib/data';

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
const LIMIT = 40;
let renderer: WebGLRenderer | null = null;
let busy: () => boolean = () => false;
let scheduled = false;

/** Pages the open spread or its next turn shows; they upload ahead of the rest. */
let near = new Set<string>();
export const setNear = (keys: string[]) => {
  near = new Set(keys);
  if (queue.some(urgent)) pump();
};

const urgent = (entry: Entry) =>
  entry.key.includes('/back-issues/cover/') || near.has(entry.key);

const emit = () => listeners.forEach((listener) => listener());

const held = (key: string) => {
  for (const keys of holders.values()) if (keys.has(key)) return true;
  return false;
};

const evict = () => {
  if (cache.size <= LIMIT) return;
  for (const entry of cache.values()) {
    if (cache.size <= LIMIT) break;
    if (held(entry.key) || (!entry.ready && !entry.failed)) continue;
    cache.delete(entry.key);
    entry.texture?.dispose();
    (entry.texture?.image as ImageBitmap | undefined)?.close?.();
  }
};

const step = () => {
  scheduled = false;
  if (!queue.length) return;
  const index = queue.findIndex(urgent);
  if (renderer && (index >= 0 || !busy())) {
    const [entry] = queue.splice(Math.max(0, index), 1);
    if (cache.get(entry.key) === entry && entry.texture) {
      renderer.initTexture(entry.texture);
      entry.ready = true;
      emit();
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

/** The persistent canvas hands over its renderer once it exists. */
export const setRenderer = (next: WebGLRenderer | null) => {
  renderer = next;
  pump();
};

/** The scene reports whether it is mid-flight or mid-flip. */
export const setBusy = (check: () => boolean) => {
  busy = check;
};

const decode = async (url: string) => {
  const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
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
  const entry: Entry = cached ?? { key, ready: false, failed: false };
  cache.set(key, entry);
  const mirror = key.startsWith('~');
  decode(mirror ? key.slice(1) : key).then(
    (bitmap) => {
      if (cache.get(key) !== entry) {
        bitmap.close();
        return;
      }
      const texture = new Texture(bitmap);
      texture.flipY = false;
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = anisotropy;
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
      entry.failed = true;
    },
  );
  evict();
  return entry;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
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

/** The 2x atlas, the size the hero and the wall already have on the page. */
const CELL_W = ATLAS.cellW * 2;
const CELL_H = ATLAS.cellH * 2;

const drawCell = (image: HTMLImageElement, index: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = CELL_W;
  canvas.height = CELL_H;
  canvas
    .getContext('2d')!
    .drawImage(
      image,
      (index % ATLAS.cols) * CELL_W,
      Math.floor(index / ATLAS.cols) * CELL_H,
      CELL_W,
      CELL_H,
      0,
      0,
      CELL_W,
      CELL_H,
    );
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/**
 * The issue's cell from its run's sprite atlas as a small texture, so a
 * click that never hovered flies a low-res cover instead of a flat colour
 * until the real one decodes. The page has already loaded the atlas, so the
 * image is usually complete on the first render.
 */
export const useAtlasCover = (issue: Issue) => {
  const [cell] = useState(() => {
    const found = findIssue(issue.id);
    if (!found) return null;
    const image = new Image();
    image.src = atlasUrl(found.run.slug, 2);
    return { image, index: found.run.issues.indexOf(found.issue) };
  });
  const [texture, setTexture] = useState(() =>
    cell?.image.complete && cell.image.naturalWidth
      ? drawCell(cell.image, cell.index)
      : null,
  );
  useEffect(() => {
    if (!cell || texture) return;
    const onLoad = () => setTexture(drawCell(cell.image, cell.index));
    cell.image.addEventListener('load', onLoad);
    return () => cell.image.removeEventListener('load', onLoad);
  }, [cell, texture]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
};
