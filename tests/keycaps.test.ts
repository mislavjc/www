import assert from 'node:assert/strict';
import { Float32BufferAttribute } from 'three';
import { it } from 'vite-plus/test';

import { keycaps } from '../src/engine/keycaps';

function keyboard(reduced = false) {
  const position = new Float32BufferAttribute([0, 4, 0, 2, 4, 0], 3);
  const color = new Float32BufferAttribute([1, 1, 1, 1, 1, 1], 3);
  const keys = keycaps(
    new Map([
      ['R', [0, 3]],
      ['P', [3, 6]],
    ]),
    position,
    color,
    reduced,
  );
  return { ...keys, position, color };
}

it('holds quick taps for a painted frame even if keyup arrives before rendering', () => {
  const keys = keyboard();
  keys.input({ kind: 'down', key: 'R' }, 0);
  keys.input({ kind: 'up', key: 'R' }, 5);
  assert.ok(keys.update(500));
  assert.ok(keys.position.getY(0) < 3);
  assert.equal(keys.position.getY(1), 4);
  assert.ok(keys.update(600));
  assert.ok(keys.position.getY(0) > 3);
  assert.equal(keys.update(660), false);
  assert.equal(keys.position.getY(0), 4);
  assert.equal(keys.color.getX(0), 1);
});

it('sleeps while held, supports simultaneous hints, and clears everything on cancellation', () => {
  const keys = keyboard();
  keys.input({ kind: 'hint', keys: ['P'] }, 0);
  keys.input({ kind: 'down', key: 'R' }, 0);
  assert.equal(keys.update(0), false);
  assert.ok(keys.color.getX(1) < 1);
  assert.ok(keys.position.getY(0) < 4);
  keys.input({ kind: 'reset' }, 100);
  assert.equal(keys.update(100), false);
  assert.deepEqual([...keys.position.array], [0, 4, 0, 2, 4, 0]);
  assert.deepEqual([...keys.color.array], [1, 1, 1, 1, 1, 1]);
});

it('reduced motion uses color alone and unknown keys never upload a buffer', () => {
  const keys = keyboard(true);
  keys.input({ kind: 'down', key: 'Z' }, 0);
  keys.update(0);
  assert.equal(keys.color.version, 0);
  keys.input({ kind: 'down', key: 'P' }, 0);
  keys.update(0);
  assert.ok(keys.color.getX(1) < 1);
  assert.equal(keys.position.getY(1), 4);
  keys.input({ kind: 'up', key: 'P' }, 120);
  assert.equal(keys.update(120), false);
  assert.equal(keys.color.getX(1), 1);
});
