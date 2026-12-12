import assert from 'node:assert/strict';
import { afterEach, it, vi } from 'vite-plus/test';

import { room } from '../src/store';
import { breakRoom } from '../src/system/Broken';

vi.mock('../src/nav', () => ({}));

afterEach(() => vi.unstubAllGlobals());

it('drops stale 3D targets and keeps all four desk destinations after renderer failure', () => {
  const classes = new Set(['live']);
  vi.stubGlobal('window', { __ready: true });
  vi.stubGlobal('document', {
    documentElement: {
      classList: {
        remove: classes.delete.bind(classes),
        add: classes.add.bind(classes),
      },
    },
  });
  room.set({ targets: [], hover: 'rec1' });
  const changed = vi.fn();
  const off = room.subscribe(changed);
  breakRoom();
  breakRoom();
  off();
  assert.equal(changed.mock.calls.length, 1);
  assert.equal(room.get().fallback, true);
  assert.equal(room.get().hover, null);
  assert.deepEqual(classes, new Set(['broken']));
  assert.deepEqual(
    room.targetsIn('desk').map((target) => target.go?.at),
    ['shelf', 'screen', 'passport', 'photos'],
  );
});
