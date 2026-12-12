import assert from 'node:assert/strict';
import * as THREE from 'three';
import { afterEach, describe, it, vi } from 'vite-plus/test';

import { Binder } from '../src/binder3d/binder';
import * as materials from '../src/binder3d/materials';
import { options } from '../src/world/protocol';

afterEach(() => {
  vi.restoreAllMocks();
  options.reduced = false;
});

describe('binder print return', () => {
  for (const reduced of [false, true]) {
    it(`clears the print before a rapid sleeve change (reduced: ${reduced})`, async () => {
      options.reduced = reduced;
      vi.spyOn(
        THREE.ImageBitmapLoader.prototype,
        'loadAsync',
      ).mockResolvedValue({
        close: vi.fn(),
      } as unknown as ImageBitmap);
      vi.spyOn(materials, 'faceArt').mockResolvedValue(new THREE.Texture());
      const binder = new Binder(
        { initTexture: vi.fn() } as unknown as THREE.WebGLRenderer,
        true,
      );
      const camera = new THREE.PerspectiveCamera();
      const step = () => binder.step(1 / 60, camera);
      const settle = () => {
        for (let i = 0; i < 240 && binder.busy; i++) step();
        assert.equal(binder.busy, false);
      };
      await binder.ready;
      binder.go(1);
      step();
      assert.equal(binder.busy, !reduced);
      settle();
      await vi.waitFor(() => assert.ok(binder['prints'].has(1)));
      assert.ok(binder.liftN(1));
      settle();
      assert.ok(binder['lift'].visible);
      binder.putBack();
      if (!reduced) {
        step();
        assert.ok(binder['lift'].visible);
      }
      binder.next();
      assert.equal(binder.idx, 2);
      for (const mesh of [binder['lift'], binder['hole'], binder['dim']])
        assert.equal(mesh.visible, false);
      assert.equal(binder['prints'].has(1), false);
      binder.next();
      binder.next();
      settle();
      assert.equal(binder.idx, 4);
      assert.equal(binder.lifted, null);
    });
  }
});
