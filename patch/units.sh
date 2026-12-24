#!/usr/bin/env bash
set -uo pipefail
[ $# = 4 ] || { echo 'usage: patch/units.sh <source of lokma> <quick|full|both> <parts> <part, from 0, or names of units, those that this commit has>
  quick: each unit without optimization, without and with the JIT; two units at a time
  full: with the address and undefined behaviour sanitizers without and with the JIT, and with a collection at each birth
  both: one after the other in the same place' >&2; exit 2; }
ways=$2
set -- "$1" "$3" "$4"
here=$(cd "$(dirname "$0")" && pwd)
source=$(cd "$1" && pwd)
commit=$(git -C "$source" rev-parse HEAD)
say() { echo "@@ $commit $*"; }
quoted() { tr '\r' '\n' | sed 's/^/| /'; }
tests=$source/src/quickjs/tests
sed -i.before 's/timeout 60 /timeout 600 /' "$tests/run.sh"
if [[ $3 =~ ^[0-9]+$ ]]; then
  mapfile -t mine < <(python3 "$here/split.py" "$tests" "$here/took.tsv" "$2" "$3")
  part="units $(($3 + 1))/$2"
else
  mine=()
  for unit in $3; do [ ! -f "$tests/$unit.c" ] || mine+=("$unit"); done
  part="some units"
fi
[ ${#mine[@]} -gt 0 ] || { say "$part none"; exit 1; }
say "$part ${mine[*]}"
logs=$(mktemp -d)
wrong=0
one() {
  local unit=$1 modes=$3 log=$logs/$1.$2 status mode line
  shift 3
  sh "$tests/run.sh" "$@" "$unit" > "$log" 2>&1
  status=$?
  for mode in $modes; do
    line=$(grep -a -m1 -E "^ok +$unit \($mode\): [0-9]+ checks, 0 failures$" "$log" | grep -a -o -E '[0-9]+ checks' | head -1)
    [ "$(grep -a -c -E "^(ok|FAIL) +$unit \($mode\)" "$log")" = 1 ] || line=
    [ $status = 0 ] || grep -a -q -E "^FAIL +$unit \(" "$log" || line=
    if [ -n "$line" ]; then
      say "unit $unit $mode ok $line"
    elif grep -q -x -F "$unit $mode" "$here/known.txt"; then
      say "unit $unit $mode differs, as on lokma"
    else
      say "unit $unit $mode FAIL"
      : > "$logs/wrong"
    fi
  done
  [ $status = 0 ] || quoted < "$log" | head -200
}
started=$SECONDS
all() {
  local unit=$1
  [ $ways = quick ] || one "$unit" full "$([ "$unit" = jit ] && echo asan_jit || echo 'asan stress asan_jit')" > "$logs/$unit.full.said" 2>&1 &
  [ $ways = full ] || one "$unit" quick "$([ "$unit" = jit ] && echo fast_jit || echo 'fast fast_jit')" --quick > "$logs/$unit.quick.said" 2>&1 &
  wait
  cat "$logs/$unit".*.said > "$logs/$unit.said"
  cat "$logs/$unit.said"
}
at_once=1
[ $ways != quick ] || at_once=2
for unit in "${mine[@]}"; do
  if [ $at_once = 1 ]; then
    all "$unit"
  else
    while [ "$(jobs -rp | wc -l)" -ge $at_once ]; do wait -n; done
    all "$unit" &
  fi
done
wait
echo "$((SECONDS - started)) seconds for ${#mine[@]} units"
[ ! -e "$logs/wrong" ] || wrong=1
say "end of $part: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
