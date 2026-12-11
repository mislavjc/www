// Pulls the v2 room app and its assets from the Portfolio crew's handoff folders into this repo, so a polish pass in
// the handoff lands here as a plain diff. Usage: node scripts/sync-handoff.mjs [handoffs-dir]
//
//   realtime-room-app/app/{index.html,src,public}   the app (WWW-44), minus the Lettra fit test
//   realtime-room/{room.glb,lightmaps.json}          WWW-6's baked room, newer than the app's copy (what the preview serves)
//   realtime-room/lightmaps/night/*.avif             night atlases the app fetches from /assets/room/night/
//   realtime-room/lightmaps/{day,night}/4k           desktop 4096² atlases, served at the same paths as the preview
//   b4-prototype/public                              WWW-39's 404 page, its room stills, icons and web manifest
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const root = process.argv[2] ?? join(homedir(), '.capy/drive/captain-portfolio/handoffs');
const app = join(root, 'realtime-room-app/app');
const room = join(root, 'realtime-room');
for (const dir of [app, room]) if (!existsSync(dir)) throw new Error(`missing handoff: ${dir}`);

const skip = new Set(['src/lettra.ts']);
const copy = (from, to) =>
  cpSync(from, to, { recursive: true, filter: (src) => ![...skip].some((s) => src.endsWith(s)) });

for (const dir of ['src', 'public']) rmSync(dir, { recursive: true, force: true });
copy(join(app, 'index.html'), 'index.html');
copy(join(app, 'src'), 'src');
copy(join(app, 'public'), 'public');

copy(join(room, 'room.glb'), 'public/assets/room/room.glb');
copy(join(room, 'lightmaps.json'), 'public/assets/room/lightmaps.json');
const night = join(room, 'lightmaps/night');
for (const f of readdirSync(night)) if (f.endsWith('.avif')) copy(join(night, f), `public/assets/room/night/${f}`);
for (const set of ['day', 'night']) copy(join(room, 'lightmaps', set, '4k'), `public/assets/room/lightmaps/${set}/4k`);

const proto = join(root, 'b4-prototype/public');
for (const f of [
  '404.html',
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'site.webmanifest',
  'system',
])
  copy(join(proto, f), `public/${f}`);
copy(join(proto, 'favicon.svg'), 'public/icon.svg');

console.log('synced from', root);
