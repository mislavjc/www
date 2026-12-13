import assert from 'node:assert/strict';
import * as THREE from 'three';
import { it } from 'vite-plus/test';

import { ticketPose } from '../src/tickets/stack';
import {
  fanFrame,
  fanPlace,
  offset,
  swipeSteps,
  ticketTurn,
  wrap,
} from '../src/tickets/turn';

it('exposes both neighbors and separates the two rigid sheets before changing their order', () => {
  for (const vertical of [true, false]) {
    const axis = vertical ? 'z' : 'x';
    const size = vertical ? 0.08 : 0.16;
    for (let n = 1; n <= 19; n++) {
      const reach = (rank: number, id: number) => {
        const { angle } = fanPlace(rank, id, vertical);
        return (
          (Math.abs(Math.cos(angle)) * size +
            Math.abs(Math.sin(angle)) * (0.24 - size)) /
          2
        );
      };
      const a = fanPlace(-0.5, n, vertical),
        b = fanPlace(0.5, wrap(n + 1), vertical);
      assert.ok(b[axis] - a[axis] > reach(-0.5, n) + reach(0.5, wrap(n + 1)));
      const next = fanPlace(1, n, vertical)[axis];
      assert.ok(next > size * 0.35 && next < size);
      for (const side of [-1, 1]) {
        const hidden = fanPlace(2.5 * side, n, vertical);
        const cover = fanPlace(1.5 * side, wrap(n + 1), vertical);
        assert.equal(hidden.x, cover.x);
        assert.equal(hidden.z, cover.z);
        assert.equal(hidden.angle, cover.angle);
        assert.ok(hidden.height < cover.height);
      }
    }
  }
});

it('distinguishes held partial pulls, committed scrubs, short flicks and changes of mind', () => {
  assert.equal(swipeSteps(0.19, 0), 0);
  assert.equal(swipeSteps(-0.16, -1.6), -1);
  assert.equal(swipeSteps(0.45, -1), 0);
  assert.equal(swipeSteps(1.78, 0), 2);
  assert.equal(swipeSteps(-0.45, 0), -1);
});

it('regrips from the displayed position and wraps without replaying a queue', () => {
  let base = 1,
    shown = 1,
    goal = 1;
  const motion = ticketTurn(
    (n) => {
      goal = n;
    },
    (n) => {
      base = n;
    },
    (p, d) => {
      shown = p ? base + p * d : goal;
    },
  );
  motion.show(1, 0);
  motion.show(19, 0);
  motion.update(125);
  const mid = shown;
  motion.drag(0.05, 125);
  assert.ok(Math.abs(offset(Math.round(mid), Math.round(shown))) <= 1);
  assert.ok(Math.abs(shown - mid - 19 - 0.05) < 1e-8);
  motion.show(1, 140);
  motion.show(2, 180);
  motion.show(1, 200);
  assert.equal(motion.update(680), false);
  assert.equal(shown, 1);
  motion.show(2, 700);
  assert.equal(motion.update(760), true);
});

it('keeps every corner on the tabletop and clear of the HUD through a full scrub', () => {
  for (const [w, h] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [805, 628],
    [1145, 608],
    [1366, 600],
  ]) {
    const aspect = w / h;
    const { vertical } = fanFrame(aspect);
    const pose = ticketPose(aspect);
    const camera = new THREE.PerspectiveCamera(pose.fov, aspect, 0.03, 30);
    camera.position.copy(pose.p);
    camera.quaternion.copy(pose.q);
    camera.updateMatrixWorld();
    const center = vertical
      ? new THREE.Vector3(-0.84, 0.7405, -2.04)
      : new THREE.Vector3(-0.81, 0.7405, -1.9);
    for (let i = -250; i <= 250; i++) {
      const card = fanPlace(i / 100, wrap(i), vertical);
      for (const x of [-0.08, 0.08])
        for (const z of [-0.04, 0.04]) {
          const point = new THREE.Vector3(x, 0, z)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), card.angle)
            .add(new THREE.Vector3(card.x, card.height, card.z))
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
            .add(center);
          assert.ok(point.x > -1 && point.x < -0.705 && point.z > -2.15);
          point.project(camera);
          assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1);
          assert.ok(((1 + point.y) * h) / 2 > 72);
        }
    }
  }
});
