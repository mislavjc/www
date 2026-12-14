import assert from 'node:assert/strict';
import * as THREE from 'three';
import { afterEach, it, vi } from 'vite-plus/test';

import { deskTools } from '../src/engine/deskTools';
import { ticketDesk, ticketStack } from '../src/tickets/stack';

vi.mock('../src/tickets/print', () => ({ paper() {}, face() {} }));
afterEach(() => vi.unstubAllGlobals());

it('sweeps every sheet around the keyboard during opening, scrubbing, gathering and passport travel', () => {
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(
        public width: number,
        public height: number,
      ) {}
      getContext() {
        return new Proxy(
          { canvas: this },
          {
            get: (ctx, key) => Reflect.get(ctx, key) ?? (() => {}),
          },
        );
      }
    },
  );
  const tools = deskTools(false).group;
  tools.updateMatrixWorld();
  const keyboard = new THREE.Box3().setFromObject(tools.children[0], true);
  const bounds = new THREE.Box3();
  for (const aspect of [1366 / 860, 390 / 844, 844 / 390]) {
    const stack = ticketStack(() => aspect);
    const check = (time: number, passport = 0) => {
      stack.update(time, passport);
      stack.group.updateMatrixWorld();
      let count = 0;
      stack.group.traverseVisible((part) => {
        if (!part.userData.ticket) return;
        count++;
        bounds.setFromObject(part, true);
        const gap = Math.max(
          keyboard.min.x - bounds.max.x,
          bounds.min.z - keyboard.max.z,
        );
        assert.ok(gap > 0.008, `${aspect} at ${time}ms: ${gap}m clearance`);
      });
      if (!stack.hit.visible) assert.equal(count, 5);
      else assert.equal(stack.group.position.z, ticketDesk.z);
    };
    stack.show(0, 0);
    stack.show(1, 0);
    for (let t = 0; t <= 880; t += 2) check(t);
    for (let t = 882; t <= 1280; t += 2) {
      stack.drag(2 * Math.sin(((t - 880) * Math.PI) / 200), t);
      check(t);
    }
    stack.show(0, 1280);
    for (let t = 1280; t <= 1940; t += 2) check(t);
    assert.deepEqual(stack.group.position, ticketDesk);
    for (let t = 1940; t <= 2240; t += 2) check(t, (t - 1940) / 300);
    const parked = stack.group.position.clone();
    stack.show(2, 2240);
    assert.deepEqual(stack.group.position, parked);
    for (let t = 2240; t <= 2680; t += 2) check(t, (2680 - t) / 440);
    stack.show(0, 2680);
    for (let t = 2680; t <= 3010; t += 2) check(t, (t - 2680) / 330);
  }
});
