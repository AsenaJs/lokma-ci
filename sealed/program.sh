#!/bin/bash
set -euo pipefail
kept=$1 system=$2 out=$3
mkdir -p "$out"
packed=$(find "$kept" -name "*lokma-${system/macos/darwin}-*.tgz" | head -1)
if [ -n "$packed" ]; then
  tar -xzf "$packed" -C "$out"
  program=$out/package/bin/lokma
else
  program=$(find "$kept" -type f \( -name lokma -o -name bun-lokma \) | head -1)
  [ -n "$program" ] || { echo "the artifact holds no package of $system and no program lokma" >&2; exit 1; }
fi
cp "$program" "$out/lokma"
chmod 755 "$out/lokma"
"$out/lokma" --version
