#!/bin/bash
# macOS: run nr render:og from apps/site after building the workspace package.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

node timeline.mjs "$work/timeline.bin"
clang++ -std=c++17 -O2 -fobjc-arc -fblocks \
  -framework AppKit -framework AVFoundation -framework CoreMedia \
  -framework CoreVideo -framework CoreImage -framework Accelerate \
  render.mm -o "$work/render"
"$work/render" "$work/timeline.bin" candy.png "$work/og.mp4"
mv "$work/og.mp4" "${1:-../../public/og.mp4}"
