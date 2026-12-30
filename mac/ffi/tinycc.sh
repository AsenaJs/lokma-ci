#!/bin/bash
set -uo pipefail
tcc=$1 kept=$2 patches=$3
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$kept"
sources="libtcc.c tccpp.c tccgen.c tccdbg.c tccelf.c tccasm.c tccrun.c"
flags="-DONE_SOURCE=0 -DCONFIG_TCC_PREDEFS=1 -DTCC_LIBTCC1=\"\" -DCONFIG_TCC_BACKTRACE=0 -DCONFIG_TCC_SEMLOCK=0 -DTCC_VERSION=\"x\" -DTCC_GITHASH=\"x\" -fno-strict-aliasing -w -O1"
case $(uname -m) in arm64 | aarch64) sources+=" arm64-gen.c arm64-link.c arm64-asm.c" ;; *) sources+=" x86_64-gen.c x86_64-link.c i386-asm.c" ;; esac
[ "$(uname)" != Darwin ] || { sources+=" tccmacho.c"; flags+=" -DTCC_TARGET_MACHO=1 -DCONFIG_CODESIGN=1 -DCONFIG_NEW_MACHO=1"; }
library() {
  local from=$1 to=$2 one
  mkdir -p "$to"
  : > "$from/config.h"
  clang -w -DC2STR "$from/conftest.c" -o "$to/c2str" && "$to/c2str" "$from/include/tccdefs.h" "$from/tccdefs_.h" || return 1
  for one in $sources; do clang $flags -I"$from" -I"$from/include" -c "$from/$one" -o "$to/${one%.c}.o" || return 1; done
}
status=0
for state in before after; do
  copy=$kept/$state
  mkdir -p "$copy"
  cp -R "$tcc" "$copy/source"
  for patch in $patches/*.patch; do
    [[ $state == before && $patch == *apple-stack* ]] || patch -s -d "$copy/source" -p$(grep -c "^--- a/" "$patch" | sed "s/^[2-9]$/1/") < "$patch" || exit 1
  done
  library "$copy/source" "$copy/built" || exit 1
  bad=0
  for seed in ${SEEDS:-1 2 3 4 structs old}; do
    work=$copy/$seed
    mkdir -p "$work"
    number=$seed
    [ $seed != structs ] || number="5 structs"
    [ $seed != old ] || number="6 old"
    python3 "$here/signatures.py" "$work" 1000 $number
    link="-w -O1 -I$copy/source -I$work $here/main.c $copy/built/*.o -lm -lpthread -ldl"
    clang $link -DTAKE_BY_CLANG "$work/take.c" -o "$work/give" || exit 1
    clang $link -DGIVE_BY_CLANG "$work/give_slots.c" -o "$work/take" || exit 1
    clang $link -o "$work/both" || exit 1
    cat "$work/take.c" > "$work/both.c"
    grep -vE '^(typedef|#include|extern|static uint64_t bits|struct .*};$)' "$work/give.c" >> "$work/both.c"
    for way in "give give.c calls by TinyCC, functions by clang" "take take.c calls by clang, functions by TinyCC" "both both.c calls and functions by TinyCC"; do
      read -r binary file name <<< "$way"
      echo "== $state, seed $seed, $name"
      "$work/$binary" "$work/$file" "$copy/source/include" 2>&1 | cut -c1-400
      [ "${PIPESTATUS[0]}" = 0 ] || bad=1
    done
  done
  [ $state = before ] || [ $bad = 0 ] || status=1
done
rm -rf "$kept"/*/source "$kept"/*/built "$kept"/*/*/give "$kept"/*/*/take "$kept"/*/*/both
exit $status
