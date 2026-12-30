#!/usr/bin/env bash
set -u

[ $# -ge 2 ] || {
  echo 'usage: exam/engine.sh <source of lokma> <quickjs-ng with test262, or a new folder for it> [random programs]' >&2
  exit 2
}
here=$(cd "$(dirname "$0")" && pwd -P)
source=$(cd "$1" && pwd -P) || exit 2
upstream=$2
programs=${3:-40000}
commit=664effea99bd2d0dcb22e7359e10c724dedf10f3
at() {
  git init -q "$1" && git -C "$1" fetch -q --depth 1 "$2" "$3" && git -C "$1" checkout -q FETCH_HEAD
}
if [ ! -f "$upstream/quickjs.c" ]; then
  [ "${EXAM_NETWORK:-0}" = 1 ] || { echo 'engine: not run, quickjs-ng is not there and there is no network (EXAM_NETWORK=1)'; exit 3; }
  at "$upstream" https://github.com/quickjs-ng/quickjs.git "$commit" || exit 3
  at "$upstream/test262" https://github.com/tc39/test262.git "$(git -C "$upstream" ls-tree HEAD test262 | awk '{ print $3 }')" || exit 3
fi
upstream=$(cd "$upstream" && pwd -P)
work=$(mktemp -d "${EXAM_FOLDER:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}/engine.XXXXXX") || exit 2
trap 'rm -rf "$work"' EXIT
within() {
  if command -v limited > /dev/null 2>&1; then limited free "$@"; else "$@"; fi
}
threads=$(getconf _NPROCESSORS_ONLN 2> /dev/null || echo 4)
[ "$threads" -le 12 ] || threads=12
unset LOKMA_JIT
wrong=0
rows=$work/rows
: > "$rows"
row() {
  echo "$1: $2"
  echo "| $1 | $2 |" >> "$rows"
}

mkdir -p "$work/engine"
cp -R "$upstream"/*.[ch] "$upstream/gen" "$work/engine/"
cp "$source"/src/quickjs/engine/*.[ch] "$work/engine/"
<<<<<<< HEAD
cp -R "$source/src/quickjs/jit" "$work/jit"
[ ! -d "$source/src/quickjs/jit2" ] || cp -R "$source/src/quickjs/jit2" "$work/jit2"
=======
for part in jit jit2 plans; do [ ! -d "$source/src/quickjs/$part" ] || cp -R "$source/src/quickjs/$part" "$work/$part"; done
>>>>>>> claims-jit
flags=
[ "${EXAM_JIT:-1}" = 0 ] || flags='-DLOKMA_JIT -DJS_KEEPS_SHAPES=true'
(cd "$work/engine" && within clang -O2 -w -std=gnu17 -D_GNU_SOURCE -funsigned-char -mno-implicit-float -DQUICKJS_NG_BUILD $flags -I. \
  -o "$work/run-test262" run-test262.c quickjs.c quickjs-libc.c libregexp.c libunicode.c dtoa.c -lm -lpthread)
suite() {
  local part=$1 log=$work/$1.log result new known
  shift
  if [ ! -x "$work/run-test262" ]; then
    row "$part, as delivered" '**WRONG**, the engine was not built'
    wrong=1
    return
  fi
  (cd "$upstream" && within "$work/run-test262" "$@") > "$log" 2>&1
  result=$(grep -a -o 'Result: .*' "$log" | tail -1)
  case $part in
    own) grep -a -E '^tests/[^ ]*\.js:[0-9]+: ' "$log" ;;
    test262) grep -a -E '^test262/[^ ]*\.js:[0-9]+: (strict mode: )?(unexpected|expected) error' "$log" | sed 's/\.js:.*/.js/' ;;
  esac | LC_ALL=C sort -u > "$work/$part.wrong"
  new=$(LC_ALL=C comm -13 "$work/known" "$work/$part.wrong")
  known=$(LC_ALL=C comm -12 "$work/known" "$work/$part.wrong" | grep -c .)
  if [ -z "$result" ]; then
    row "$part, as delivered" '**WRONG**, it did not come to its end'
    tail -5 "$log"
    wrong=1
  elif [ -n "$new" ]; then
    row "$part, as delivered" "**WRONG**, ${result#Result: }, $(printf '%s\n' "$new" | grep -c .) files that are not known"
    printf '%s\n' "$new" | head -40
    wrong=1
  else
    row "$part, as delivered" "right, ${result#Result: }, $known files differ as they are known to"
  fi
}
LC_ALL=C sort -u "$here/engine-known.txt" > "$work/known"
suite own -c tests.conf
suite test262 -m -c test262.conf -t "$threads" -a
if [ "${EXAM_JIT:-1}" = 0 ]; then
  row 'without the JIT and with every function translated' 'does not apply, delivered without the JIT'
elif sh "$source/src/quickjs/tests/jit/engine.sh" "$upstream" "$programs" 2>&1 | tee "$work/jit.log"; [ "${PIPESTATUS[0]}" = 0 ]; then
  row 'without the JIT and with every function translated' 'right, the same'
else
  row 'without the JIT and with every function translated' '**WRONG**'
  wrong=1
fi
{
  echo
  echo "## Exam of the engine, $(uname -sm)"
  echo
  echo '| point | answer |'
  echo '|---|---|'
  cat "$rows"
} | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit $wrong
