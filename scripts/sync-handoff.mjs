// Pulls the v2 room app from the Portfolio crew's handoff folders into this repo, so a polish pass in the handoff
// lands here as a plain diff. Usage: node scripts/sync-handoff.mjs [handoffs-dir]
//
//   realtime-room-app/app/{index.html,src,public}   the app (WWW-44), with every asset the preview serves (WWW-6's
//                                                   baked room, lightmaps incl. 4k, WWW-40's passport and binder,
//                                                   the room-native 404 and 500 pages)
//   b4-prototype/public                              WWW-39's icons and web manifest
import { cpSync, existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const root = process.argv[2] ?? join(homedir(), '.capy/drive/captain-portfolio/handoffs');
const app = join(root, 'realtime-room-app/app');
if (!existsSync(app)) throw new Error(`missing handoff: ${app}`);

const copy = (from, to) => cpSync(from, to, { recursive: true });

for (const dir of ['src', 'public']) rmSync(dir, { recursive: true, force: true });
copy(join(app, 'index.html'), 'index.html');
copy(join(app, 'src'), 'src');
copy(join(app, 'public'), 'public');

const proto = join(root, 'b4-prototype/public');
for (const f of [
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'site.webmanifest',
])
  copy(join(proto, f), `public/${f}`);

console.log('synced from', root);
