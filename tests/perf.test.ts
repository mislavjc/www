import assert from 'node:assert/strict';
import type { WebGLRenderer } from 'three';
import { it, vi } from 'vite-plus/test';

import { perf } from '../src/perf';

it('keeps a rolling timing window and forwards fresh intervals after it fills', () => {
  const gl = {
    getContext: () => ({ getExtension: () => null }),
    getPixelRatio: () => 1,
    info: { reset() {}, render: {}, memory: {} },
  } as unknown as WebGLRenderer;
  let now = 0;
  const timer = vi.spyOn(performance, 'now').mockImplementation(() => now);
  try {
    const tick = (moving: boolean, delay: number, duration: number) => {
      now += delay;
      return perf.frame(
        moving,
        () => {
          now += duration;
        },
        gl,
      );
    };
    for (let i = 0; i < 1000; i++) tick(true, 14, 2);
    assert.equal(perf.stats().p50, 16);
    for (let i = 0; i < 1000; i++) tick(true, 20, 4);
    assert.deepEqual(tick(false, 26, 5), { cpu: 5, interval: 30 });
    assert.equal(perf.stats().n, 600);
    assert.equal(perf.cpu.length, 600);
    assert.equal(perf.stats().p50, 24);
    assert.equal(perf.stats().cpuP95, 4);
    assert.equal(perf.stats().max, 30);
    assert.equal(tick(true, 1000, 2).interval, undefined);
    perf.reset();
    assert.equal(perf.stats().n, 0);
    assert.equal(tick(false, 12, 1).interval, 14);
    assert.deepEqual(perf.frames, [14]);
    assert.deepEqual(perf.cpu, [1]);
  } finally {
    timer.mockRestore();
  }
});
