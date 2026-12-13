import assert from 'node:assert/strict';
import { it } from 'vite-plus/test';

import { ticketTurn } from '../src/tickets/turn';

function stack() {
  const state = { front: 0, sheet: 0, progress: 0, direction: 0 };
  const turn = ticketTurn(
    (n) => {
      state.front = n;
    },
    (n) => {
      state.sheet = n;
    },
    (p, d) => {
      state.progress = p;
      state.direction = d;
    },
  );
  turn.show(1, 0);
  return { ...turn, state };
}

it('reveals the next ticket under the original, then reverses without swapping sheets', () => {
  const t = stack();
  t.show(2, 0);
  assert.ok(t.update(120));
  assert.equal(t.state.front, 2);
  assert.equal(t.state.sheet, 1);
  const half = t.state.progress;
  assert.ok(half > 0.4 && half < 0.7);
  t.show(1, 120);
  assert.ok(t.update(130));
  assert.ok(Math.abs(t.state.progress - half) < 0.06);
  assert.equal(t.update(950), false);
  assert.equal(t.state.front, 1);
  assert.equal(t.state.progress, 0);
});
it('tracks the hand in both directions, pauses under the finger, and cancels without advancing', () => {
  const t = stack();
  t.drag(-0.4, 90);
  assert.equal(t.state.direction, -1);
  assert.equal(t.state.front, 19);
  assert.equal(t.state.progress, 0.4);
  assert.equal(t.update(850), false);
  assert.equal(t.state.progress, 0.4);
  t.drag(0.36, 1020);
  assert.equal(t.state.direction, 1);
  assert.equal(t.state.front, 2);
  t.drag(0, 3000);
  assert.ok(t.update(3016));
  assert.equal(t.update(3900), false);
  assert.equal(t.state.front, 1);
});
it('commits a held swipe, coalesces repeated steps, and leaves no motion after exit', () => {
  const t = stack();
  t.drag(0.52, 30);
  t.show(2, 840);
  assert.ok(t.update(856));
  for (const [i, n] of [3, 4, 5, 4, 3, 4, 5, 6, 5].entries()) {
    t.show(n, 870 + i * 31);
    t.update(880 + i * 31);
  }
  for (let now = 1160; now < 2000; now += 16) t.update(now);
  assert.equal(t.update(2010), false);
  assert.equal(t.state.front, 5);
  t.show(4, 2200);
  t.show(0, 2210);
  assert.equal(t.update(2220), false);
  assert.equal(t.state.progress, 0);
});
it('reduced motion changes the print immediately without allocating the curling sheet', () => {
  const t = stack();
  t.show(19, 50, true);
  assert.equal(t.update(60), false);
  assert.equal(t.state.front, 19);
  assert.equal(t.state.sheet, 0);
});
