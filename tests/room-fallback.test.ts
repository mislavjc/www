import assert from 'node:assert/strict';
import { ImageBitmapLoader } from 'three';
import { afterEach, it, vi } from 'vite-plus/test';

import { room } from '../src/store';
import { breakRoom } from '../src/system/Broken';
import { roomLoader } from '../src/world/model';

vi.mock('../src/nav', () => ({}));

afterEach(() => vi.unstubAllGlobals());

it('decodes worker textures without the DOM when Chrome on iOS omits the Safari version', async () => {
  vi.stubGlobal('navigator', {
    userAgent:
      'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 CriOS/159 Mobile Safari/604.1',
  });
  vi.stubGlobal('createImageBitmap', vi.fn());
  const result = await roomLoader().parseAsync(
    JSON.stringify({ asset: { version: '2.0' }, scenes: [{}] }),
    '',
  );
  assert.ok(result.parser.textureLoader instanceof ImageBitmapLoader);
});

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
