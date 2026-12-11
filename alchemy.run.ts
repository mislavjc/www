// mislavjc.com on Cloudflare: one Worker serving the prerendered room build as Workers static assets, with the
// /__site/* proxy, Markdown negotiation and the analytics proxy in worker/index.ts. Same Alchemy v2 setup as Logokod
// (mislavjc/logokod-web): state lives in the Cloudflare account (Cloudflare.state()), so CI and local deploys share it.
//
// Stages: `production` (deploy:production), `pr-<n>` per pull request (CI), anything else for local tries.
// The custom domain is opt-in: production stays on workers.dev until ATTACH_CUSTOM_DOMAIN=true is set for a
// production deploy, which attaches mislavjc.com and redirects www to it. Moving the live domain is Mislav's call.
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Alchemy from 'alchemy';
import * as Effect from 'effect/Effect';

const STAGE = process.env.ALCHEMY_STAGE ?? `dev_${process.env.USER ?? 'local'}`;
const PRODUCTION = STAGE === 'production';
const ATTACH_CUSTOM_DOMAIN = process.env.ATTACH_CUSTOM_DOMAIN === 'true';
if (ATTACH_CUSTOM_DOMAIN && !PRODUCTION) {
  throw new Error('ATTACH_CUSTOM_DOMAIN only applies to the production stage.');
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
  'binder3d',
  'thumbs',
];

export const Website = Cloudflare.Website.StaticSite('Website', {
  command: 'bun run build',
  outdir: 'dist',
  main: './worker/index.ts',
  compatibility: { date: '2026-12-01' },
  env: {
    STAGE,
    // Logokod runs on a workers.dev URL in this same account, which a Worker cannot fetch (error 1042), so the proxy
    // reaches it through a service binding. Read-only: Alchemy never updates or deletes a looked-up Worker.
    LOGOKOD: Cloudflare.Worker.lookup({
      name: 'logokod-web-website-production-xrgbc7v6snblwf52',
    }),
  },
  assets: {
    htmlHandling: 'auto-trailing-slash',
    notFoundHandling: '404-page',
    runWorkerFirst: ['/*', ...STATIC_DIRS.map((dir) => `!/${dir}/*`)],
  },
  observability: { enabled: true },
  ...(ATTACH_CUSTOM_DOMAIN
    ? { domain: { name: 'mislavjc.com', redirects: ['www.mislavjc.com'] } }
    : {}),
});

export default Alchemy.Stack(
  'mislavjc-www',
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const site = yield* Website;
    return { url: site.url, stage: STAGE };
  }),
);
