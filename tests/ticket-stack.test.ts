import assert from 'node:assert/strict';
import * as THREE from 'three';
import { it } from 'vite-plus/test';

import { concerts } from '../lib/data';
import { basePose, Rig } from '../src/engine/rig';
import { showLabel, shows } from '../src/tickets/shows';
import {
  fanCenter,
  ticketDesk,
  ticketPose,
  ticketYaw,
} from '../src/tickets/stack';
import { fanFrame } from '../src/tickets/turn';

it('picks the passport immediately after returning from tickets, before another frame', () => {
  const aspect = 390 / 844;
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.03, 30);
  const rig = new Rig(camera);
  rig.set(ticketPose(aspect));
  camera.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  let arrived = false;
  rig.go(basePose('desk', aspect), {
    reduced: true,
    onArrive() {
      arrived = true;
      ray.setFromCamera(
        new THREE.Vector2((333 / 390) * 2 - 1, 1 - (472 / 844) * 2),
        camera,
      );
      const passport = new THREE.Vector3(-0.5, 0.745, -1.5);
      assert.ok(ray.ray.distanceToPoint(passport) < 0.04);
    },
  });
  assert.ok(arrived);
});

it('keeps every notes entry, including shared dates and grouped acts', () => {
  assert.equal(concerts.length, 19);
  assert.equal(shows.length, 22);
  let start = 0;
  for (const { artist, location, date } of concerts) {
    const acts =
      artist === 'Yung Lean & Bladee'
        ? ['Yung Lean', 'Bladee']
        : artist === 'Ecco2k / Have a Nice Life / Panchiko'
          ? ['Ecco2k', 'Have a Nice Life', 'Panchiko']
          : [artist];
    assert.deepEqual(
      shows.slice(start, start + acts.length),
      acts.map((name) => ({ artist: name, location, date })),
    );
    start += acts.length;
  }
  assert.equal(start, shows.length);
  shows.forEach(({ artist, location, date }, i) => {
    const label = showLabel(i + 1);
    for (const field of [artist, location, date, `${i + 1} of ${shows.length}`])
      assert.ok(label.includes(field));
  });
});

it('frames the entire ticket above the room controls in both orientations', () => {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [1366, 600],
  ]) {
    const aspect = width / height;
    const center = fanCenter(fanFrame(aspect).vertical);
    for (const [pose, anchor, yaw] of [
      [basePose('desk', aspect), ticketDesk, ticketYaw],
      [ticketPose(aspect), center, -Math.PI / 2],
    ] as const) {
      const camera = new THREE.PerspectiveCamera(pose.fov, aspect, 0.03, 30);
      if (anchor === ticketDesk && width >= height && height <= 540)
        camera.setViewOffset(width, height - 56, 0, 0, width, height);
      camera.position.copy(pose.p);
      camera.quaternion.copy(pose.q);
      camera.updateMatrixWorld();
      for (const x of [-0.08, 0.08]) {
        for (const z of [-0.04, 0.04]) {
          const point = new THREE.Vector3(x, 0.0045, z)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
            .add(anchor);
          if (anchor === ticketDesk) {
            assert.ok(point.z > -1.8 + 0.13945);
            assert.ok(point.x < -0.5 - 0.088);
          }
          point.project(camera);
          assert.ok(
            Math.abs(point.x) < 1 &&
              Math.abs(point.y) < 1 &&
              Math.abs(point.z) < 1,
          );
          assert.ok((height * (1 + point.y)) / 2 > 72);
        }
      }
    }
  }
});
