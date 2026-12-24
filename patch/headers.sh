#!/usr/bin/env bash
set -uo pipefail
[ $# = 1 ] || { echo 'usage: patch/headers.sh <source of lokma>   compiles each header of src/quickjs alone, as the build of a whole program meets them. Three need the inside of the engine and are left out' >&2; exit 2; }
source=$(cd "$1" && pwd)
commit=$(git -C "$source" rev-parse HEAD)
say() { echo "@@ $commit $*"; }
quoted() { tr '\r' '\n' | sed 's/^/| /'; }
cd "$source/src/quickjs" || exit 1
work=$(mktemp -d)
bun "$source/src/codegen/generate-node-errors.ts" --codegen-path="$work/codegen" --types-path="$work/codegen" > /dev/null || exit 1
wrong=0
for header in *.h; do
  case $header in bake.h | module_env.h | module_live.h) say "header $header left out"; continue ;; esac
  printf '#include "%s"\n' "$header" > "$work/one.c"
  if clang -std=gnu17 -D_GNU_SOURCE -funsigned-char -DLOKMA_JIT -I. -I"$work/codegen" -w -fsyntax-only "$work/one.c" 2> "$work/said"; then say "header $header ok"; else say "header $header FAIL"; quoted < "$work/said" | head -20; wrong=1; fi
done
say "end of headers: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
