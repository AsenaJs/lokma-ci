#!/usr/bin/env bash
set -uo pipefail
[ $# = 4 ] || { echo 'usage: patch/second.sh <source of lokma> <quickjs-ng with test262> <small|back|checked|units|units-0-3|plain-wasm+v8|engine|speed> <how many random programs of each kind>
  The second compiler of the JIT on the processor of this machine. FLAGS go to every build.
  small: first the back end alone, which asks for the exits, the calls and the memory of the code by themselves, then eleven programs in the engine; it ends at the first that is wrong;
  back: the back end alone, ten times the random lists; checked: the engine with every question that the code can ask itself, and random programs;
  units: the units with everything compiled, units-0-3: the first of three shares of them, units-of-jit+death: these, plain-wasm+v8: these units as run.sh runs them, without the second compiler; engine: own tests, test262 and random programs as delivered; speed: small programs, with and without it' >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd)
source=$(cd "$1" && pwd)
upstream=$2
part=$3
programs=$4
tests=$source/src/quickjs/tests
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
threads=$(getconf _NPROCESSORS_ONLN 2> /dev/null || echo 4)
[ "$threads" -le 8 ] || threads=8
wrong=0
say() { echo "@@ $part: $*"; }
right() { say "ok $*"; }
fails() { say "FAIL $*"; wrong=1; }
asks=
case $(uname -sm) in "Darwin arm64") asks=-DJ2_HAS_WRITER ;; esac
grep -q -s 'arm64.h too' "$source/src/quickjs/jit/t2_target.h" && asks=-DJ2_HAS_WRITER
read -r -a flags <<< "-std=gnu17 -D_GNU_SOURCE -funsigned-char -w $asks ${FLAGS:-}"
all=(-DB2_VERIFIES -DJ2_SHOWS -DJ2_ASKS -DT2_ASKS_HELD)
if [ ! -d "$source/src/quickjs/jit2" ] && [[ $part != plain-* ]]; then
  [ "$part" = small ] || fails 'this commit has no second compiler'
  say 'this commit has no second compiler, only parts named plain-… say something here'
  exit $wrong
fi
if command -v limited > /dev/null; then within() { limited run "$@"; }; else within() { "$@"; }; fi
export -f within

if [ "$part" = small ] || [ "$part" = checked ] || [ "$part" = speed ]; then
  upstream=$(cd "$upstream" && pwd)
  mkdir -p "$work/engine"
  cp -R "$upstream"/*.[ch] "$upstream/gen" "$work/engine/"
  cp "$source"/src/quickjs/engine/*.[ch] "$work/engine/"
  for folder in jit jit2 wasm; do [ ! -d "$source/src/quickjs/$folder" ] || cp -R "$source/src/quickjs/$folder" "$work/$folder"; done
  walks=
  if [ "$part" = checked ] && [ -f "$tests/jit/walks.js" ]; then
    python3 "$here/second/walks.py" "$work/jit2" && walks=1 || fails 'the counter of walks does not fit into jit2/'
  fi
  printf '%s\n' 'globalThis.process ??= { argv: ["", "", ...scriptArgs.slice(-2)], env: {}, exit(n) { std.exit(n); }, version: "", versions: {}, on() {}, stdout: { write: s => std.out.puts(s) } };' > "$work/before.js"
fi
shell() {
  local name=$1
  shift
  (cd "$work/engine" && clang -O2 -g1 -fno-omit-frame-pointer "${flags[@]}" -DQUICKJS_NG_BUILD -DLOKMA_JIT -DJS_KEEPS_SHAPES=true "$@" -I. -o "$work/$name" \
    qjs.c gen/repl.c gen/standalone.c quickjs.c quickjs-libc.c libregexp.c libunicode.c dtoa.c -lm -lpthread -ldl) || fails "$name was not built"
}
compiles() {
  LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2=2 LOKMA_JIT2_LOG=$work/compiled within "$work/$1" -e 'const l = [1, 2, 3]; function f() { let s = 0; for (let i = 0; i < 3; i++) s += l[i]; return s; } for (let i = 0; i < 99; i++) f();'
  grep -a -q '^code' "$work/compiled" && right 'functions are compiled' || fails 'nothing was compiled, everything below would be the same and say nothing'
}
compare() {
  local shell=$1 script=$2 first=$3 name=$2.$3.$1
  shift 3
  unset WALKS_TO
  LOKMA_JIT=0 within timeout 300 "$work/$shell" --std -I "$work/before.js" "$tests/jit/$script.js" "$@" > "$work/$name.0" 2>&1
  echo "ended with $?" >> "$work/$name.0"
  case $script in walks | walked) export WALKS_TO=$work/walks.of.$shell.$script ;; *) unset WALKS_TO ;; esac
  LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2=2 within timeout 300 "$work/$shell" --std -I "$work/before.js" "$tests/jit/$script.js" "$@" > "$work/$name.2" 2>&1
  echo "ended with $?" >> "$work/$name.2"
  if ! cmp -s "$work/$name.0" "$work/$name.2"; then
    echo "$script $* in $shell:"
    diff -a "$work/$name.0" "$work/$name.2" | head -8 | cut -c1-300
    : > "$work/different.$shell.$script"
  elif ! grep -a -q -x 'ended with 0' "$work/$name.0"; then
    echo "$script $* in $shell says nothing: $(tail -2 "$work/$name.0" | tr '\n' ' ' | cut -c1-300)"
    : > "$work/different.$shell.$script"
  fi
  rm -f "$work/$name".[02]
}
export -f compare
export work tests

back() {
  clang -O1 -g1 "${flags[@]}" "$tests/back.c" "$source"/src/quickjs/engine/{libregexp,libunicode}.c -lm -o "$work/back" || fails 'back was not built'
}
scripts='second conditions captured looks returns properties joins loops literals names inline'
more='bits unwound called-once corners empty sizes lent callbacks grown borrow walked'
case $part in
  small)
    back
    for count in 1 10 100 1000 6000; do
      within timeout 600 "$work/back" 1 $count > "$work/small" 2>&1
      status=$?
      if [ $status != 0 ] || ! grep -a -q '[1-9][0-9]* checks, 0 failures$' "$work/small"; then
        tail -8 "$work/small" | cut -c1-300
        fails "back, the first $count lists, ended with $status"
        break
      fi
      right "back, the first $count lists: $(tail -1 "$work/small")"
    done
    if [ $wrong = 0 ]; then
      shell ask "${all[@]}"
      compiles ask
      for script in $scripts; do
        compare ask "$script" 0
        [ ! -e "$work/different.ask.$script" ] || { fails "$script.js"; break; }
        right "$script.js"
      done
    fi
    ;;
  back)
    back
    for ((i = 0; i < threads; i++)); do
      (within timeout 1200 "$work/back" $((1 + i * 10000000)) $((programs * 10 / threads)) > "$work/back.$i" 2>&1 || : > "$work/back.wrong"; tail -3 "$work/back.$i") &
    done
    wait
    [ -e "$work/back.wrong" ] && { grep -a -h -m5 FAIL "$work"/back.[0-9]*; fails 'the machine code and the interpreter differ'; }
    within timeout 600 "$work/back" > "$work/usual" 2>&1 && right "$(tail -1 "$work/usual")" || { tail -5 "$work/usual"; fails usual; }
    ;;
  checked)
    shell ask "${all[@]}" &
    shell early "${all[@]}" -DJ2_POLLS_BEFORE=0 -DJS_INTERRUPT_COUNTER_INIT=4 &
    wait
    compiles ask
    for script in $scripts $more; do
      [ ! -f "$tests/jit/$script.js" ] || printf '%s\n' "ask $script 0"
    done > "$work/list"
    for script in numbers random interrupted rounds facts finallies known matrix engine-calls called-once-random growing through walks; do
      [ -f "$tests/jit/$script.js" ] || continue
      for ((i = 0; i < programs; i += 50)); do
        echo "ask $script $i $i 50"
        case $script in rounds | facts | finallies | called-once-random | growing | through | walks) echo "early $script $i $i 50" ;; esac
      done
    done >> "$work/list"
    xargs -P "$threads" -L 1 bash -c 'compare "$@"' _ < "$work/list"
    for script in ${walks:+ask.walked ask.walks early.walks}; do
      took=$(sort -k1,1 -k2,2n "$work/walks.of.$script" 2> /dev/null | awk '{ most[$1] = $2 } END { for (what in most) printf "%s %s ", what, most[what] }')
      case $took in *'short '*) right "$script took the short way: $took" ;; *) fails "$script never took the short way of a walk: ${took:-nothing counted}" ;; esac
    done
    for script in $(cut -d' ' -f1,2 "$work/list" | sort -u | tr ' ' .); do
      [ -e "$work/different.$script" ] && fails "$script" || right "$script, $(grep -c "^${script/./ } " "$work/list") runs"
    done
    ;;
  units*)
    mine=()
    if [[ $part =~ ^units-([0-9]+)-([0-9]+)$ ]]; then
      while read -r unit; do mine+=("$unit"); done < <(python3 "$here/split.py" "$tests" "$here/took.tsv" "${BASH_REMATCH[2]}" "${BASH_REMATCH[1]}")
      [ ${#mine[@]} -gt 0 ] || fails 'no units'
    elif [[ $part == units-of-* ]]; then
      IFS=+ read -r -a mine <<< "${part#units-of-}"
      for unit in "${mine[@]}"; do [ -f "$tests/$unit.c" ] || fails "there is no unit $unit"; done
    fi
    say "${#mine[@]} units ${mine[*]:-all}"
    sed -i.before 's/time=280/time=1200/' "$tests/run.sh"
    if [ -n "${ONE_MODE:-}" ]; then
      sed -i.before 's/^  modes="$modes shares"$/  :/' "$tests/run.sh"
      grep -q 'modes shares' "$tests/run.sh" && fails 'the mode shares is still there'
      say 'without the mode shares, which has the first JIT alone'
    fi
    LIMIT_SECONDS=${LIMIT_SECONDS:-600} JIT2=only sh "$tests/run.sh" ${mine[@]+"${mine[@]}"} 2>&1 | tee "$work/units" | grep -a -v '^ok'
    grep -a -c '^ok .* ([a-z0-9_]*): [0-9]* checks, 0 failures' "$work/units" | sed 's/$/ units are right/'
    grep -a -q '^FAIL\|^skip  the JIT' "$work/units" || ! grep -a -q '^ok' "$work/units" && fails units || right units
    ;;
  plain-*)
    names=${part#plain-}
    sed -i.before 's/timeout 60 /timeout 900 /; s/time=60/time=900/' "$tests/run.sh"
    export ASAN_OPTIONS=handle_abort=1
    sh "$tests/run.sh" ${names//+/ } 2>&1 | tee "$work/units" | grep -a -E '^ok .* \([a-z0-9_]*\): |^FAIL|FATAL|ERROR|^ *#[0-9]|error:|Undefined symbols'
    grep -a -q -E '^FAIL|^skip  the JIT' "$work/units" || ! grep -a -q '^ok' "$work/units" && fails "$names without the second compiler" || right "$names without the second compiler"
    ;;
  engine)
    sh "$tests/jit/engine.sh" "$upstream" "$programs" 2>&1 | tee "$work/engine.log"
    [ "${PIPESTATUS[0]}" = 0 ] && right engine || fails engine
    ;;
  speed)
    shell fast
    compiles fast
    for turn in 1 2 3; do
      for second in 0 1; do
        LOKMA_JIT2=$second within timeout 300 "$work/fast" --std -I "$work/before.js" "$here/second/prices.js" > "$work/prices.$second.$turn" || fails "prices.js with LOKMA_JIT2=$second"
      done
    done
    python3 - "$work" <<'END' || fails 'the prices were not read'
import json, math, sys
rows = {second: [json.loads(open(f"{sys.argv[1]}/prices.{second}.{turn}").read().splitlines()[-1]) for turn in (1, 2, 3)] for second in (0, 1)}
best = {second: {name: min(row[name] for row in all) for name in all[0]} for second, all in rows.items()}
print("| ns for one | first JIT | second compiler | part |\n|---|---:|---:|---:|")
parts = {name: best[1][name] / best[0][name] for name in best[0] if best[0][name]}
for name, part in sorted(parts.items(), key=lambda p: p[1]):
    print(f"| {name} | {best[0][name]:.2f} | {best[1][name]:.2f} | {part:.2f} |")
print(f"geometric mean {math.exp(sum(map(math.log, parts.values())) / len(parts)):.3f} of the time")
END
    [ $wrong = 1 ] || right prices
    ;;
esac
say "end: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
