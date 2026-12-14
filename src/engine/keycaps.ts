import type { BufferAttribute } from 'three';
import type { KeyFeedback } from '../world/protocol';

export function keycaps(
  ranges: Map<string, [number, number]>,
  position: BufferAttribute,
  color: BufferAttribute,
  reduced: boolean,
) {
  const rest = position.array.slice(),
    white = color.array.slice();
  const active = new Map<string, { first?: number; release?: number }>();
  const dirty = new Set<string>();
  let hint: string[] = [];
  function input(event: KeyFeedback, now: number) {
    if (event.kind === 'reset') {
      active.forEach((_, key) => dirty.add(key));
      active.clear();
    }
    if (event.kind === 'hint' || event.kind === 'reset') {
      hint.forEach((key) => dirty.add(key));
      hint = event.kind === 'hint' ? event.keys : [];
      hint.forEach((key) => dirty.add(key));
    } else if (ranges.has(event.key)) {
      if (event.kind === 'down') active.set(event.key, {});
      else {
        const cap = active.get(event.key);
        if (cap) cap.release = now;
      }
      dirty.add(event.key);
    }
  }
  function update(now: number) {
    let moving = false;
    for (const key of dirty) {
      const range = ranges.get(key);
      const cap = active.get(key);
      let depth = 0;
      if (cap) {
        cap.first ??= now;
        depth = 1;
        if (cap.release !== undefined) {
          const elapsed = now - Math.max(cap.first + 60, cap.release);
          depth = reduced ? Number(elapsed < 0) : (1 - Math.min(1, Math.max(0, elapsed / 95))) ** 2;
          if (!depth) active.delete(key);
          else moving = true;
        }
      }
      if (!cap || cap.release === undefined || !depth) dirty.delete(key);
      if (!range) continue;
      const [start, end] = range;
      const glow = Math.max(hint.includes(key) ? 0.88 : 0, depth);
      for (let i = start; i < end; i += 3) {
        position.array[i + 1] = rest[i + 1] - (reduced ? 0 : depth * 1.5);
        color.array[i] = white[i] * (1 - glow * 0.99);
        color.array[i + 1] = white[i + 1] * (1 - glow * 0.86);
        color.array[i + 2] = white[i + 2] * (1 + glow * 1.7);
      }
      for (const attribute of [position, color]) {
        if (attribute.updateRanges.length >= ranges.size) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, attribute.array.length);
        } else attribute.addUpdateRange(start, end - start);
        attribute.needsUpdate = true;
      }
    }
    return moving;
  }
  return { input, update };
}
