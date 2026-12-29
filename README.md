# mislavjc.com

Mislav's room: a real-time three.js scene under a one-sentence header. Every place in the room is a URL
(`/`, `/top-artists`, `/top-artists/3`, `/table`, `/passport`, `/photographs`, `/doseg` and the other project
sites), and the project sites play live on the monitor through a same-origin proxy.

## Stack

- **Vite+** (`vp`) for everything: dev server and Rolldown build, Vitest, Oxlint (type-aware, with type checking) and
  Oxfmt. Config lives in [vite.config.ts](vite.config.ts).
- **Cloudflare Workers** with static assets, deployed with **Alchemy** ([alchemy.run.ts](alchemy.run.ts)). The Worker
  ([worker/index.ts](worker/index.ts)) serves the prerendered pages, the `/__site/*` proxy
  ([worker/proxy.ts](worker/proxy.ts)), Markdown for agents (`Accept: text/markdown` or `<page>.md`) and the Plausible
  proxy. Static directories (`/_app`, `/assets`, `/passport3d`, …) are served by the asset layer without the Worker.
- **bun** as the package manager and script runner.

## Layout

```
index.html, src/, public/   the room app, static scene and page assets
lib/                        site identity and the text content (notes, about, contact, privacy), Markdown and llms.txt
scripts/prerender.ts        after vp build: per-route HTML with its own meta, text pages, sitemap, robots, _headers
worker/                     the Cloudflare Worker
tests/                      Vitest and Playwright (tests/browser)
```

## Develop

```bash
bun install
vp dev            # the room on :5300 (no /__site proxy; the monitor falls back to its stills)
vp check          # format + lint + types
vp test
bun run build     # dist/
bun run dev:cf    # alchemy dev: the Worker and assets locally (needs a Cloudflare profile)
```

## Browser checks

Run against the same production build used for PR previews:

```bash
bunx playwright install --with-deps --no-shell chromium webkit
VITE_PR_PREVIEW=true bun run build
bun run test:browser
```

Playwright serves `dist/` on port 5301. Chromium and WebKit exercise touch input at 390×844, including
a poster tap while the app module is held back and a rotation to 844×390 with Projects open. The album test
steps the room's fixed clock so returning a print and turning the sleeve happen without an intervening animation
frame. It compares the first frame of the turn to the same browser's open album and zoomed print, not a golden
image. The fallback test denies WebGL and offscreen rendering. Desktop Chromium checks gallery clicks and local
context loss in HTML-in-canvas, and keyboard tab navigation and frame retention in CSS3D.

The two external sites are local HTML fixtures passed through `rewriteHtml`. Photography includes a real print and
the crash-triggering title blend mode. The room, renderer, browser service worker and controls are real. This does
not check upstream availability, Cloudflare routing or physical iPhone behavior.

## Room assets

Ticket links use `/shows/<artist>-<date>` so inserting a newer show doesn't move a shared ticket.
Keep artist and date stable once published. The short `/shows` and numbered routes follow stack order.
After editing concerts or the ticket artwork, run `bunx playwright install chromium` and
`bun scripts/ticket-cards.mjs` and commit the matching `public/assets/cards/shows/` JPEGs.

The repository is the source of truth. Review new bake files individually and refresh the matching day/night
stills in `public/poster/` when lighting, camera framing or the default monitor changes. Capture the current
room with `?bare&screen=hic&clock=fixed&reduced&mode=day` and `mode=night`, not an older desk plate.
Check the Photography archive in `src/screen/gallery.webp` against the live tab first. The monitor also
appears in the desk detail and touch variants, the table and the portrait passport. Bump the matching poster
URLs in `index.html`. Check the error pages at `/404` and `/500` after building. Their `poster/mac-*.webp`
stills use the desk at 2400×1000 and 540×1200, captured at 2× with the same flags except
`screen=css3d&nodof&dpr=2` and `#screen-layer` hidden. Check the screen corners if the camera changes.

The desk light follows the displayed project, not the URL or live iframe pixels. To refresh a `screenLight.ts`
profile, resize the project capture (`public/sites/` or `src/screen/gallery.webp`) to 90×50, take rows
10–41 and average `(channel / 255) ** 2.2` over each 30-pixel-wide third, left to right, in RGB order.
Constellator is rendered locally without a capture and shares Photography’s neutral profile.

`bun run build` packs the GLB into a content-hashed gzip stream under `/_app/` and writes its URL to the
`room-model` meta tag. The room worker starts fetching it before importing the renderer.
The original GLB remains the development and compatibility fallback. Verify that the
Network panel shows one model request, not both. Use `?mode=day`, `?mode=night` or `?at=HH:MM` (Zagreb) for
comparisons, `?screen=css3d` to exercise the Safari path, and `window.__app.perf.stats()` for moving-frame timings.
Each percentile uses the latest 600 samples of its series. Worker mode reports the last GPU time, not GPU percentiles.

Keep `global_fetch_strictly_public` enabled so Photography goes through the public Worker route, not its
underlying origin. The proxy normalizes the gallery title's blend mode before first paint: `difference`
in the embedded gallery crashes Chrome's HTML-in-canvas renderer. Test changes to the embed with
`?screen=hic` on a compatible Chromium build, including a round trip to Doseg.

## Deploy

Alchemy stores production state in Cloudflare. After a successful `main` push run, **Deploy production** checks
that the tested SHA still matches `main` before deploying that commit to the live
Worker. For a manual retry, run **Actions → Deploy production → Run workflow** on `main`. It runs checks,
tests and a build first. Both paths share one queue and skip outdated commits just before deployment.
Alchemy rebuilds from that SHA. A push during an upload won't interrupt it.

### Previews

CI uploads only `dist/` for same-repository PRs targeting `main`. Fork PRs run checks only.
After CI passes, **Actions → Worker Preview** checks the open PR's SHA and publishes the static files with
the Worker and Alchemy config from `main`. PR changes to Worker code or infrastructure aren't previewed.
Logokod appears as a linked capture instead of a live service binding.
Stoop, Ferry and Rack use linked captures when the preview Worker does not yet recognize their proxy routes.

The job summary links to `pr-<number>` and its pinned deployment on `www-review`. These public URLs
are noindex, not private. Each run uses fresh local state. On close, **Preview closed** sends only the PR
number in its run name. **Delete Worker Preview** runs on `main`, checks that the PR is still closed, then
deletes its Preview by API, not the parent Worker. Publish and cleanup share a queue per PR.

### Setup

- Restrict the GitHub `Production` environment to the `main` branch. Store `PRODUCTION_CLOUDFLARE_API_TOKEN`
  and `PRODUCTION_CLOUDFLARE_ACCOUNT_ID` **only** there. For unattended releases, omit required reviewers.
  Alchemy needs Workers Scripts Edit, Secrets Store Edit and Account Settings Read, not DNS or route access.
- Restrict `Preview` to `main` too. Store `PREVIEW_CLOUDFLARE_API_TOKEN` and `PREVIEW_CLOUDFLARE_ACCOUNT_ID`
  only there. Use an account-owned **Individual Workers Editor** token scoped to `www-review` alone.
  Never put either environment's credentials in repository secrets.
- The `www-review` parent needs a deployed 404-only module and both workers.dev and Preview URLs enabled.
  Keep it free of routes, domains and service bindings. `CLOUDFLARE_WORKERS_SUBDOMAIN=mislavjc` avoids
  account-wide discovery. No shared Alchemy state or Secrets Store access is needed for previews.

### Verify and roll back

Check the expected build at `https://mislavjc.com`, `/about`, `/passport` and a missing page (404).
Verify `https://www.mislavjc.com/about?x=1` returns a single 308 to `https://mislavjc.com/about?x=1`.

For a regression, pause merges and check for pending releases. In Cloudflare, open the production Worker →
**Deployments** and roll back to the last known good version. Verify again, then revert or fix the bad change
on `main` before the next release. A manual run redeploys current `main`, not an older version.

**Never remove the `mislavjc.com/*` Worker route.** Both hosts use proxied placeholder addresses. Keep DNS,
proxying and the `www` redirect intact. There is no fallback origin.

### Embed trust boundary

The proxy strips incoming cookies and HTTP authorization and discards upstream `Set-Cookie`. Embedded
sessions that require these credentials are unsupported. This **does not isolate scripts**: the seven proxied projects
and permitted subdomains are served in unsandboxed same-origin frames with framing protections removed for
DOM interaction and canvas painting. Their scripts can access the parent, origin storage and non-HttpOnly
cookies, and make same-origin requests. Confirm control of the sites, dependencies and subdomains before
launch. For any untrusted project, use a static capture plus an external link and remove the proxy route.
Stronger isolation requires a separate origin, constrained sandbox and validated messaging instead of direct
DOM access; the current HTML-in-canvas path cannot paint cross-origin frames.
