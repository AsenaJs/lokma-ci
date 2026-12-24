#!/usr/bin/env bash
set -u

[ $# -ge 2 ] || {
  echo 'usage: exam/engine.sh <source of lokma> <quickjs-ng with test262, or a new folder for it> [random programs]' >&2
  exit 2
}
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

build() {
  local name=$1
  shift
  mkdir -p "$work/$name/engine"
  cp -R "$upstream"/*.[ch] "$upstream/gen" "$work/$name/engine/"
  if [ "$name" = ours ]; then
    cp "$source"/src/quickjs/engine/*.[ch] "$work/ours/engine/"
    cp -R "$source/src/quickjs/jit" "$work/ours/jit"
  fi
  (cd "$work/$name/engine" && within clang -O2 -w -std=gnu17 -D_GNU_SOURCE -funsigned-char -mno-implicit-float -DQUICKJS_NG_BUILD "$@" -I. \
    -o "../run-test262" run-test262.c quickjs.c quickjs-libc.c libregexp.c libunicode.c dtoa.c -lm -lpthread)
}
flags=
[ "${EXAM_JIT:-1}" = 0 ] || flags='-DLOKMA_JIT -DJS_KEEPS_SHAPES=true'
build original &
build ours $flags &
wait
suite() {
  local name=$1 part=$2
  shift 2
  (cd "$upstream" && within "$work/$name/run-test262" "$@") > "$work/$name.$part.log" 2>&1
  echo $? > "$work/$name.$part.code"
  grep -a -o 'Result: .*' "$work/$name.$part.log" | tail -1 > "$work/$name.$part.result"
  grep -a -E '^[^ ]*test[^ ]*\.js:' "$work/$name.$part.log" | sort -u > "$work/$name.$part.wrong"
}
for part in own test262; do
  if [ ! -x "$work/original/run-test262" ] || [ ! -x "$work/ours/run-test262" ]; then
    row "$part" '**WRONG**, the engine was not built'
    wrong=1
    continue
  fi
  case $part in
    own) what='-c tests.conf' ;;
    test262) what="-m -c test262.conf -t $threads -a" ;;
  esac
  for name in original ours; do
    suite "$name" "$part" $what
  done
  result=$(cat "$work/ours.$part.result")
  new=$(comm -13 "$work/original.$part.wrong" "$work/ours.$part.wrong")
  if [ -z "$result" ] || [ ! -s "$work/original.$part.result" ]; then
    row "$part" "**WRONG**, no result (exit $(cat "$work/original.$part.code") and $(cat "$work/ours.$part.code"))"
    tail -5 "$work/ours.$part.log"
    wrong=1
  elif [ -n "$new" ] || { [ "$(cat "$work/ours.$part.code")" != 0 ] && [ "$(cat "$work/original.$part.code")" = 0 ]; }; then
    row "$part" "**WRONG**, ${result#Result: }, $(printf '%s\n' "$new" | grep -c .) that the original passes"
    printf '%s\n' "$new" | head -40
    wrong=1
  else
    row "$part" "right, ${result#Result: }, the original ${part}: $(sed 's/^Result: //' "$work/original.$part.result")"
  fi
done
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
