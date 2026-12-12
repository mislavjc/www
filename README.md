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

## Deploy

State is kept in the Cloudflare account (`Cloudflare.state()`), as on Logokod, so CI and local deploys share it.

| Stage        | How                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------- |
| `pr-<n>`     | CI on every pull request, when the repo has Cloudflare secrets; destroyed when the PR closes |
| `production` | Actions → Deploy production (manual) or `bun run deploy:production`                          |

Production stays on its workers.dev URL until the custom domain is attached: run the production workflow with
`attach_custom_domain` ticked (or `ATTACH_CUSTOM_DOMAIN=true bun run deploy:production`). That attaches `mislavjc.com`
and redirects `www.mislavjc.com` to it, which moves live traffic.

Repository secrets: `CLOUDFLARE_API_TOKEN` (Account: Workers Scripts Edit, Secrets Store Edit, Account Settings Read; for
the domain step also Zone: Workers Routes Edit, DNS Edit and SSL and Certificates Edit on mislavjc.com, plus Zone Read) and
`CLOUDFLARE_ACCOUNT_ID`.
