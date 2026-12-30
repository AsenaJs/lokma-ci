#!/usr/bin/env bash
set -uo pipefail
[ $# = 3 ] || { echo 'usage: patch/engine.sh <source of lokma> <new folder for quickjs-ng> <0|1|compare>
  0, 1: the engine as it is delivered, LOKMA_JIT=0 or 1: its own tests and test262, each failing file by name
  compare: 40,000 random programs, the own tests and test262 once more, without the JIT and with every function translated at its first call' >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd)
source=$(cd "$1" && pwd)
upstream=$2 how=$3
commit=$(git -C "$source" rev-parse HEAD)
say() { echo "@@ $commit $*"; }
quoted() { tr '\r' '\n' | sed 's/^/| /'; }
at() { [ -e "$1/.git" ] || { git init -q "$1" && git -C "$1" fetch -q --depth 1 "$2" "$3" && git -C "$1" checkout -q FETCH_HEAD; }; }
at "$upstream" https://github.com/quickjs-ng/quickjs.git 664effea99bd2d0dcb22e7359e10c724dedf10f3 || exit 1
at "$upstream/test262" https://github.com/tc39/test262.git "$(git -C "$upstream" ls-tree HEAD test262 | awk '{ print $3 }')" || exit 1
upstream=$(cd "$upstream" && pwd)
work=$(mktemp -d)
started=$SECONDS
wrong=0
if [ "$how" = compare ]; then
  sh "$source/src/quickjs/tests/jit/engine.sh" "$upstream" 40000 > "$work/log" 2>&1 || wrong=1
  quoted < "$work/log" | tail -120
  programs=$(grep -a -o -E '^ok +random: [0-9]+ programs' "$work/log" | grep -a -o -E '[0-9]+' | sort -u | tr '\n' ' ')
  say "random programs, without the JIT against LOKMA_JIT 1, 2 and 7: ${programs:-no answer} $([ $wrong = 0 ] && echo ok || echo FAIL)"
else
  mkdir -p "$work/engine"
  cp -R "$upstream"/*.[ch] "$upstream/gen" "$work/engine/"
  cp "$source"/src/quickjs/engine/*.[ch] "$work/engine/"
  for part in jit jit2 plans; do [ ! -d "$source/src/quickjs/$part" ] || cp -R "$source/src/quickjs/$part" "$work/$part"; done
  (cd "$work/engine" && clang -O2 -w -std=gnu17 -D_GNU_SOURCE -funsigned-char -mno-implicit-float -DQUICKJS_NG_BUILD -DLOKMA_JIT -DJS_KEEPS_SHAPES=true -I. \
    -o "$work/run-test262" run-test262.c quickjs.c quickjs-libc.c libregexp.c libunicode.c dtoa.c -lm -lpthread) || { say "engine jit=$how was not built"; exit 1; }
  export LOKMA_JIT=$how
  LC_ALL=C sort -u "$here/../exam/engine-known.txt" > "$work/known"
  for part in own test262; do
    options=(-c tests.conf)
    [ $part = own ] || options=(-m -c test262.conf -t "$(getconf _NPROCESSORS_ONLN)" -a)
    (cd "$upstream" && "$work/run-test262" "${options[@]}") > "$work/$part.log" 2>&1
    case $part in
      own) grep -a -E '^tests/[^ ]*\.js:[0-9]+: ' "$work/own.log" ;;
      test262) grep -a -E '^test262/[^ ]*\.js:[0-9]+: (strict mode: )?(unexpected|expected) error' "$work/test262.log" | sed 's/\.js:.*/.js/' ;;
    esac | LC_ALL=C sort -u > "$work/$part.wrong"
    result=$(grep -a -o -E 'Result: [0-9]+/[0-9]+' "$work/$part.log" | tail -1)
    say "$part jit=$how ${result#Result: }"
    [ -n "$result" ] || { wrong=1; quoted < "$work/$part.log" | tail -20; }
    while IFS= read -r file; do
      say "error jit=$how ${file%%:*}"
      grep -q -x -F -- "$file" "$work/known" || { say "new error jit=$how ${file%%:*}"; quoted <<< "$file"; wrong=1; }
    done < "$work/$part.wrong"
  done
fi
echo "$((SECONDS - started)) seconds"
say "end of engine $how: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
