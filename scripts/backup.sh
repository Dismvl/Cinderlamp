#!/usr/bin/env bash
# Off-VM durability: git bundle + source tarball in the Agent Store.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dest="/cursor/stores/self/backup"
mkdir -p "$dest"
git -C "$root" bundle create "$dest/cinderlamp.bundle" --all
tar \
  --exclude node_modules \
  --exclude dist \
  --exclude test-results \
  --exclude playwright-report \
  --exclude .git \
  -czf "$dest/cinderlamp-src.tar.gz" \
  -C "$root" .
echo "backup: $dest/cinderlamp.bundle"
echo "backup: $dest/cinderlamp-src.tar.gz"
