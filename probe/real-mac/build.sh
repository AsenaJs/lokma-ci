#!/bin/sh
set -eu
lokma=$1 upstream=$2 out=$3
here=$(cd "$(dirname "$0")" && pwd)
made=$(mktemp -d)
trap 'rm -rf "$made"' EXIT
mkdir -p "$made/engine" "$out"
cp "$upstream"/*.[ch] "$made/engine/"
cp -r "$upstream/gen" "$made/engine/gen"
cp "$lokma"/src/quickjs/engine/*.[ch] "$made/engine/"
cp -r "$lokma/src/quickjs/jit" "$made/jit"
oldest=
[ "$(uname -s)" != Darwin ] || oldest=-mmacosx-version-min=13.0
clang -O2 -w -std=gnu17 -D_GNU_SOURCE -funsigned-char -mno-implicit-float -DQUICKJS_NG_BUILD -DLOKMA_JIT $oldest \
  -DJS_KEEPS_SHAPES=true -DJS_YOUNG_STEP=4096 -I"$made/engine" -o "$out/engine" \
  "$made/engine/qjs.c" "$made/engine/gen/repl.c" "$made/engine/gen/standalone.c" \
  "$made/engine/quickjs.c" "$made/engine/quickjs-libc.c" "$made/engine/libregexp.c" "$made/engine/libunicode.c" "$made/engine/dtoa.c" -lm -lpthread
cp "$out/engine" "$out/engine-entitled"
if [ "$(uname -s)" = Darwin ]; then
  codesign --force --sign - --entitlements "$lokma/entitlements.plist" "$out/engine-entitled"
  codesign -dv "$out/engine" 2>&1 | grep -i "flags\|signature"
  codesign -dv --entitlements - "$out/engine-entitled" 2>&1 | grep -i "flags\|signature\|key"
  otool -L "$out/engine"
fi
cp "$here/checks.mjs" "$here/worker.mjs" "$here/before.js" "$here/run.sh" "$here/READ-ME-FIRST.txt" "$lokma/src/quickjs/tests/jit/random.js" "$out/"
cp "$upstream/LICENSE" "$out/LICENSE-quickjs-ng.txt"
git -C "$lokma" rev-parse HEAD > "$out/commit.txt"
