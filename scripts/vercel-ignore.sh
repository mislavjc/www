#!/usr/bin/env bash
# Vercel Ignored Build Step: exit 0 skips the build, exit 1 builds.
# Production (main) always builds. Previews build only for the long-lived
# lab branches, and only when something that changes the site changed since
# the branch's last successful deployment.

ref="${VERCEL_GIT_COMMIT_REF:-}"
[ "$VERCEL_ENV" = production ] && exit 1

case "$ref" in
  lab/back-issues | lab/design-system | lab/swaps) ;;
  *) echo "skip: $ref is not a preview branch"; exit 0 ;;
esac

base="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -z "$base" ] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  git fetch --quiet --depth=50 origin "$ref" 2>/dev/null
  git cat-file -e "$base^{commit}" 2>/dev/null || exit 1
fi

if git diff --quiet "$base" HEAD -- \
  app components lib public middleware.ts next.config.ts \
  package.json bun.lock tsconfig.json postcss.config.mjs vercel.json \
  ':(exclude)*.md'; then
  echo "skip: no site changes since $base"
  exit 0
fi
exit 1
