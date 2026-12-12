# mislavjc.com

Mislav's room: a real-time three.js scene (React Three Fiber) under a one-sentence header. Every place in the room is a URL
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
tests/                      Vitest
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

## Room assets

The repository is the source of truth. The original `sync:handoff` import predates the renderer and phone changes;
running it over the app would overwrite them. Review new bake files individually and refresh the matching day/night
stills in `public/poster/` when lighting or camera framing changes.

`bun run build` packs the GLB into a content-hashed gzip stream under `/_app/` and points the room preload and
loader at the same URL. The original GLB remains the development and compatibility fallback. Verify that the
Network panel shows one model request, not both. Use `?mode=day`, `?mode=night` or `?at=HH:MM` (Zagreb) for
comparisons, `?screen=css3d` to exercise the Safari path, and `window.__app.perf.stats()` for moving-frame timings.

Keep `global_fetch_strictly_public` enabled so Photography goes through the public Worker route, not its
underlying origin. The proxy normalizes the gallery title's blend mode before first paint: `difference`
in the embedded gallery crashes Chrome's HTML-in-canvas renderer. Test changes to the embed with
`?screen=hic` on a compatible Chromium build, including a round trip to Doseg.

## Deploy

State is kept in the Cloudflare account (`Cloudflare.state()`), as on Logokod, so CI and local deploys share it.

| Stage        | How                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------- |
| `pr-<n>`     | CI on every pull request, when the repo has Cloudflare secrets; destroyed when the PR closes |
| `production` | Actions → Deploy production (manual) or `bun run deploy:production`                          |

The manual workflow runs only on `main`. It updates the production Worker, **not DNS or redirects**. Before
cutover this is a workers.dev smoke test; after cutover it updates the live site. Merging alone doesn't run it.
The old `ATTACH_CUSTOM_DOMAIN=true` option now fails closed. Alchemy beta.88 treats redirect hosts as additional
Custom Domains and attaches them concurrently, so a conflict on `www` could leave the apex switched.

Repository secrets: `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (account: Workers Scripts Edit, Secrets
Store Edit and Account Settings Read). Keep separate, zone-scoped cutover access out of the deploy job.

### Launch runbook

1. **Before merging**, keep Vercel's known-good deployment and both domain bindings available. Confirm a push to
   `main` cannot replace that deployment. Record its URL/version, export the current DNS records and record the
   route, redirect and TLS state. As of the 12 Dec 2026 audit the apex was a **proxied A `76.76.21.21`** and `www`
   a **proxied CNAME `cname.vercel-dns.com`**, both Auto TTL. Recheck in Cloudflare, not with a public DNS lookup
   that sees proxy addresses. Verify `www/about?x=1` still redirects to `https://mislavjc.com/about?x=1` with 308.
2. **After approval**, deploy the reviewed commit from `main` to the production environment. Check that its
   workers.dev URL serves the expected entry and room, `/about`, `/passport`, a 404 and the six embedded sites.
   Check `X-Robots-Tag: noindex` on HTML, `/about.md`, `/about` with `Accept: text/markdown`, and a static asset.
   `/js/pa.js` must be empty and POST `/api/event` a 202 without forwarding. Only `https://mislavjc.com` on the
   production stage enables analytics and removes the blanket noindex. `noindex` is not access control.
3. **Stop on a mismatch**: verify account, active zone, deployed Worker name/version, valid edge certificates,
   apex and `www` DNS, Worker routes (including wildcards), Custom Domains, redirect rules and rule order.
   Require Zone Read, DNS Read, Workers Routes Read, Workers Scripts Read and redirect-rule read access for
   preflight. Stop if anything is unknown, the two hosts have changed owners, an overlapping rule exists, or
   Cloudflare asks to replace another service. Do not use override flags or edit Photography or other subdomains.
4. **Apex only, in an approved window**: the reversible first cutover is a
   [Worker Route](https://developers.cloudflare.com/workers/configuration/routing/routes/) `mislavjc.com/*` to
   the verified production Worker (Workers Routes Write). Leave the proxied Vercel A record in place. Record the
   new route ID. Do not add a wildcard hostname or also attach a Custom Domain. If a
   [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) is needed
   instead, schedule that separately: it provisions DNS and TLS and may require replacing the existing A record.
   Require explicit approval for that replacement, Workers Scripts Write and appropriate zone DNS Edit and SSL
   and Certificates Edit access for changes and recovery. Attach only `mislavjc.com`; never attach `www` over
   the existing CNAME.
5. **Verify before changing `www`**: check apex HTTPS, the exact build, navigation, embeds, sitemap, canonicals,
   HTML and both Markdown variants, intended noindex detail pages and real analytics script. Check the
   workers.dev URL is still noindex and untracked. Then independently create a
   [Single Redirect](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/create-api/)
   (Dynamic URL Redirects Write): filter `http.host eq "www.mislavjc.com"`, dynamic target
   `concat("https://mislavjc.com", http.request.uri.path)`, **preserve query string**, status 308. Keep the
   proxied `www` CNAME. Add only this rule, never overwrite the zone ruleset. Record its ID and verify a direct
   one-hop redirect including path and query. Keep the Vercel fallback until the rollback window closes.

**Rollback on failed validation:** disable only the new `www` rule if created. Remove the new apex route by
its recorded ID; the existing Vercel origin then serves traffic again. If a Custom Domain was used instead,
detach that apex binding and restore its saved proxied A record. Restore the saved proxied `www` CNAME if
changed. Verify the old deployment over HTTPS, `/about`, `/contact`, `/privacy` and the original `www` 308
in a fresh client. Do not destroy the Worker or rely on a redeploy with the domain omitted: omission does not
detach a Custom Domain. There is no earlier Worker version on the first cutover.

### Embed trust boundary

The proxy strips incoming cookies and HTTP authorization and discards upstream `Set-Cookie`. Embedded
sessions that require these credentials are unsupported. This **does not isolate scripts**: the six projects
and permitted subdomains are served in unsandboxed same-origin frames with framing protections removed for
DOM interaction and canvas painting. Their scripts can access the parent, origin storage and non-HttpOnly
cookies, and make same-origin requests. Confirm control of the sites, dependencies and subdomains before
launch. For any untrusted project, use a static capture plus an external link and remove the proxy route.
Stronger isolation requires a separate origin, constrained sandbox and validated messaging instead of direct
DOM access; the current HTML-in-canvas path cannot paint cross-origin frames.
