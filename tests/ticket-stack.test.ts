import assert from 'node:assert/strict';
import * as THREE from 'three';
import { it } from 'vite-plus/test';

import { concerts } from '../lib/data';
import { showLabel, shows } from '../src/tickets/shows';
import { ticketPose } from '../src/tickets/stack';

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
    const pose = ticketPose(aspect);
    const camera = new THREE.PerspectiveCamera(pose.fov, aspect, 0.03, 30);
    camera.position.copy(pose.p);
    camera.quaternion.copy(pose.q);
    camera.updateMatrixWorld();
    for (const x of [-0.08, 0.08]) {
      for (const z of [-0.04, 0.04]) {
        const point = new THREE.Vector3(x, 0, z)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2 + 0.09)
          .add(new THREE.Vector3(-0.78, 0.745, -2.047))
          .project(camera);
        assert.ok(
          Math.abs(point.x) < 1 &&
            Math.abs(point.y) < 1 &&
            Math.abs(point.z) < 1,
        );
        assert.ok((height * (1 + point.y)) / 2 > 72);
      }
    }
  }
});
