import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { it } from 'vite-plus/test';

import { weeklyIssue } from '../src/rack/issues';

it('changes the desk issue on Monday at Zagreb midnight in standard and summer time', () => {
  for (const midnight of [
    '2026-12-20T23:00Z',
    '2027-03-28T22:00Z',
    '2027-10-31T23:00Z',
  ]) {
    const t = Date.parse(midnight);
    assert.notEqual(weeklyIssue(t - 1).path, weeklyIssue(t).path);
    assert.equal(weeklyIssue(t).path, weeklyIssue(t + 6 * 86400000).path);
  }
});

it('rotates twelve distinct Rack readers with matching local scans', () => {
  const issues = Array.from({ length: 13 }, (_, week) =>
    weeklyIssue(Date.UTC(2026, 11, 14 + 7 * week)),
  );
  assert.equal(new Set(issues.map(({ path }) => path)).size, 12);
  assert.deepEqual(issues[0], issues[12]);
  for (const { path, cover } of issues) {
    assert.match(path, /^\/[a-z-]+\/[\w-]+$/);
    assert.equal(cover, `/assets/rack/${path.split('/')[2]}.webp`);
    assert.ok(existsSync(`public${cover}`));
  }
});
