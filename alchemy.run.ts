// mislavjc.com on Cloudflare: one Worker serving the prerendered room build as Workers static assets, with the
// /__site/* proxy, Markdown negotiation and the analytics proxy in worker/index.ts. Same Alchemy v2 setup as Logokod
// (mislavjc/logokod-web): state lives in the Cloudflare account (Cloudflare.state()), so CI and local deploys share it.
//
// Stages: `production` (deploy:production), `pr-<n>` per pull request (CI), anything else for local tries.
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Alchemy from 'alchemy';
import * as Effect from 'effect/Effect';

const STAGE = process.env.ALCHEMY_STAGE ?? `dev_${process.env.USER ?? 'local'}`;
const review = process.env.WWW_REVIEW === 'true';
if (review && !/^pr-[1-9]\d*$/.test(STAGE)) {
  throw new Error('A review requires a numeric pr-<number> stage.');
}
if (
  process.env.ATTACH_CUSTOM_DOMAIN &&
  process.env.ATTACH_CUSTOM_DOMAIN !== 'false'
) {
  throw new Error(
    'Domain attachment is separate from deployment. See Deploy in README.md.',
  );
}

// Directories served straight from the asset layer, never through the Worker (keep in sync with public/ and the
// build's assetsDir). Everything else runs the Worker first.
const STATIC_DIRS = [
  '_app',
  'assets',
  'fonts',
  'foot',
  'globe',
  'objects',
  'passport',
  'passport3d',
  'photo',
  'poster',
  'records',
  'sites',
  'sounds',
  'binder3d',
  'thumbs',
];

export const Website = Cloudflare.Website.StaticSite('Website', {
  command: review ? 'test -s dist/index.html' : 'bun run build',
  ...(review && { preview: { of: 'www-review', name: STAGE } }),
  outdir: 'dist',
  main: './worker/index.ts',
  compatibility: {
    date: '2026-12-01',
    flags: ['global_fetch_strictly_public'],
  },
  env: {
    STAGE,
    // Logokod runs on a workers.dev URL in this same account, which a Worker cannot fetch (error 1042), so the proxy
    // reaches it through a service binding. Read-only: Alchemy never updates or deletes a looked-up Worker.
    ...(!review && {
      LOGOKOD: Cloudflare.Worker.lookup({
        name: 'logokod-web-website-production-xrgbc7v6snblwf52',
      }),
    }),
  },
  assets: {
    htmlHandling: 'auto-trailing-slash',
    notFoundHandling: '404-page',
    runWorkerFirst: ['/*', ...STATIC_DIRS.map((dir) => `!/${dir}/*`)],
  },
  observability: { enabled: true },
});

export default Alchemy.Stack(
  review ? 'www-review' : 'mislavjc-www',
  {
    providers: Cloudflare.providers(),
    state: review ? Alchemy.localState() : Cloudflare.state(),
  },
  Effect.gen(function* () {
    const site = yield* Website;
    return { url: site.url, stage: STAGE };
  }),
);
