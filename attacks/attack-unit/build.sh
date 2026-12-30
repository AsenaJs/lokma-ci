#!/bin/bash
usage='usage: build.sh <folder quickjs of a stage> <folder in memory> [flags such as -DFORCE_GC_AT_MALLOC]   PLAIN=1 builds without sanitizers, only then the engine has arenas for small blocks (ARENAS=n of the program looks at them)'
cd "$(dirname "$0")/../../.." || exit 1
export LOKMA=$PWD; . spikes/jit/env.sh
T=$(realpath "${1:?$usage}") U=${2:?$usage}; shift 2; mkdir -p "$U"
sanitizers="-fsanitize=address,undefined -fno-sanitize-recover=undefined"; [ -z "$PLAIN" ] || sanitizers=
base="-O1 -g1 $sanitizers -std=gnu17 -D_GNU_SOURCE -funsigned-char -w"
[ -d "$U/codegen" ] || tools/limited run bun bun/src/codegen/generate-node-errors.ts --codegen-path="$U/codegen" --types-path="$U/codegen" || exit 1
for p in libregexp libunicode dtoa; do [ -f "$U/$p.o" ] || tools/limited free clang $base -c "$T/engine/$p.c" -o "$U/$p.o" || exit 1; done
tools/limited glue-asan clang $base -DLOKMA_JIT -DT2_CALLS_BEFORE=1 "$@" -I"$U/codegen" -I"$T/tests" spikes/speed/attack-unit/attack.c "$U"/{libregexp,libunicode,dtoa}.o -lm -lpthread -o "$U/attack"
