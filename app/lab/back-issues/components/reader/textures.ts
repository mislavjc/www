'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClampToEdgeWrapping,
  DataTexture,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from 'three';

const loader = new TextureLoader();
loader.setCrossOrigin('anonymous');

const prepare = (texture: Texture, mirror: boolean, anisotropy: number) => {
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
  return texture;
};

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

const prune = (prev: Map<string, Texture>, wanted: string[]) => {
  let changed = false;
  const next = new Map(prev);
  for (const [id, texture] of prev) {
    if (wanted.includes(id)) continue;
    texture.dispose();
    next.delete(id);
    changed = true;
  }
  return changed ? next : prev;
};

/**
 * Streams the requested textures, keeps the ones still wanted and disposes of
 * the rest, so only the window around the current spread lives on the GPU.
 */
export const useTextures = (keys: string[], anisotropy = 8) => {
  const joined = keys.join('|');
  const wanted = useMemo(() => (joined ? joined.split('|') : []), [joined]);
  const [loaded, setLoaded] = useState<Map<string, Texture>>(() => new Map());
  const pending = useRef(new Set<string>());
  const live = useRef<string[]>([]);

  useEffect(() => {
    live.current = wanted;
    for (const id of wanted) {
      if (loaded.has(id) || pending.current.has(id)) continue;
      pending.current.add(id);
      const mirror = id.startsWith('~');
      loader.load(
        mirror ? id.slice(1) : id,
        (texture) => {
          pending.current.delete(id);
          if (!live.current.includes(id)) {
            texture.dispose();
            return;
          }
          prepare(texture, mirror, anisotropy);
          setLoaded((prev) => {
            if (prev.has(id)) {
              texture.dispose();
              return prev;
            }
            const next = prune(prev, live.current);
            const out = next === prev ? new Map(prev) : next;
            out.set(id, texture);
            return out;
          });
        },
        undefined,
        () => pending.current.delete(id),
      );
    }
    const stale = [...loaded.keys()].some((id) => !wanted.includes(id));
    if (!stale) return;
    const frame = requestAnimationFrame(() =>
      setLoaded((prev) => prune(prev, live.current)),
    );
    return () => cancelAnimationFrame(frame);
  }, [wanted, loaded, anisotropy]);

  const latest = useRef(loaded);
  useEffect(() => {
    latest.current = loaded;
  }, [loaded]);

  useEffect(() => {
    const liveRef = live;
    const latestRef = latest;
    return () => {
      liveRef.current = [];
      for (const texture of latestRef.current.values()) texture.dispose();
    };
  }, []);

  return loaded;
};
