#!/bin/bash
set -uo pipefail
part=$1 program=$2 stock=$3 source=$4 kept=$5
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$kept"
export BUN_ENABLE_CRASH_REPORTING=0 DO_NOT_TRACK=1 NO_COLOR=1
if [[ $part == *,* ]]; then
  bad=0
  for one in ${part//,/ }; do
    began=$SECONDS
    bash "$0" "$one" "$2" "$3" "$4" "$5/$one" || { bad=1; echo "@@ RED $one"; }
    echo "@@ $one took $((SECONDS - began)) s"
  done
  exit $bad
fi
wrong=0
is() {
  local name=$1
  shift
  if "$@"; then echo "@@ ok    $name"; else echo "@@ WRONG $name, ended with $?"; wrong=1; fi
}
within() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }
units() {
  LIMIT_SECONDS=900 JIT2=0 sh "$source/src/quickjs/tests/run.sh" "$@" 2>&1 | tee "$kept/units.txt"
  grep -a '^ok' "$kept/units.txt" | grep -c 'checks, 0 failures' | sed 's/$/ are right/'
  if grep -a '^FAIL  \|^skip  the JIT' "$kept/units.txt" || ! grep -a -q '^ok' "$kept/units.txt"; then wrong=1; fi
}
of() {
  case $1 in
    off) echo LOKMA_JIT=0 LOKMA_REHEARSE=0 ;;
    first) echo LOKMA_JIT2=0 LOKMA_REHEARSE=0 ;;
    each) echo LOKMA_JIT=1 LOKMA_JIT2=0 ;;
    all) echo LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2=2 LOKMA_REHEARSE=2 ;;
    delivered) echo LOKMA_NIX=1 ;;
  esac
}
three() {
  local name=$1 seconds=$2 way
  shift 2
  for way in ${WAYS:-off first delivered each all}; do
    env $(of $way) perl -e 'alarm shift; exec @ARGV or exit 127' "$seconds" "$@" > "$kept/$name.$way" 2> "$kept/$name.$way.err"
    echo "ended with $?" >> "$kept/$name.$way"
    tail -1 "$kept/$name.$way.err" | cut -c1-600
    [ $way = off ] || is "$name, $way as off" diff "$kept/$name.off" "$kept/$name.$way"
    is "$name, $way ends well" grep -q '^ended with 0$' "$kept/$name.$way"
  done
  head -20 "$kept/$name.off"
}
case $part in
  units-*)
    IFS=- read -r _ share shares <<< "$part"
    names=$(python3 "$here/../patch/split.py" "$source/src/quickjs/tests" "$here/../patch/took.tsv" "$shares" "$share" | tr '\n' + | sed 's/+$//')
    units ${names//+/ }
    ;;
  random)
    PATH=$(dirname "$stock"):$PATH is run.ts "$stock" "$source/src/quickjs/tests/jit/run.ts" "$program" "${PROGRAMS:-4000}"
    ;;
  attacks-*)
    IFS=- read -r _ share shares <<< "$part"
    is attacks python3 "$here/attacks.py" "$program" "$stock" "$here/rows.txt" "$kept/attacks" "$share/$shares"
    ;;
  before)
    is before python3 "$here/before/run.py" --old "$program" --new "$program" --stock "$stock" -j 3 --out "$kept/before.tsv" --details "$kept/before"
    is 'nothing is worse with the JIT' test "$(grep -c REGRESSION "$kept/before.tsv")" = 0
    cut -f 1-3 "$kept/before.tsv" | grep -v 'ok$' | grep 'REGRESSION\|changed\|fixed'
    ;;
  life)
    sw_vers 2> /dev/null; sysctl -n machdep.cpu.brand_string 2> /dev/null
    three families 240 "$program" "$here/programs/families.mjs"
    three load 90 "$program" "$here/programs/load.mjs" 30
    "$program" build --compile --minify --bytecode --format=esm "$here/programs/load.mjs" --outfile "$kept/two" > /dev/null || wrong=1
    three load-compiled 60 "$kept/two" 10
    rm -f "$kept/one" "$kept/two"
    ;;
  stuck)
    for form in "32 0 none" "0 3 none" "0 3 all" "0 1 all" "4 1 some" "32 3 none" "32 3 some"; do
      for who in lokma-off lokma stock; do
        which=$program
        [ $who != stock ] || which=$stock
        way=delivered
        [ $who != lokma-off ] || way=off
        code=0
        said=$(env $(of $way) SAMPLE="$kept/${form// /-}.$who.sample" perl -e 'alarm shift; exec @ARGV or exit 127' 40 "$which" "$here/programs/stuck.mjs" 5 $form 2>&1) || code=$?
        echo "| $form | $who | $code | $(echo "$said" | tail -3 | tr '\n' ' ' | cut -c1-700) |"
        [ $code = 0 ] || [ $who = stock ] || wrong=1
      done
    done
    ;;
  numbers)
    cat > "$kept/hello.js" <<< 'console.log("hello")'
    cat > "$kept/rest.mjs" <<< 'using s = Bun.serve({ port: 0, fetch: r => Response.json({ path: new URL(r.url).pathname }) }); for (let i = 0; i < 300; i++) await Promise.all(Array.from({ length: 50 }, async (_, n) => (await fetch(`${s.url}${i}/${n}`)).json())); await Bun.sleep(1500); console.log(Math.round(process.memoryUsage().rss / 1024)); process.exit(0)'
    is numbers python3 "$here/prices.py" "$program" "$kept"
    ;;
  asks) bash "$here/../probe/mac-rights.sh" "$here/../probe/mac-rights.c" ;;
  jit) units jit jit_threads ;;
  named-*) names=${part#named-}; units ${names//+/ } ;;
  exam) is exam bash -c 'cd "$1" && bash ci/release/exam.sh macos-arm64' _ "$(cd "$here/../.." && pwd)" ;;
  rights) is rights bash "$here/rights.sh" "$program" "$source" ;;
  suite-*)
    IFS=- read -r _ share shares <<< "$part"
    is suite bash "$here/suite.sh" "$share" "$shares" "$program" "$stock" "$kept"
    ;;
  speed) is speed bash "$here/speed.sh" "$program" "$source" "$stock" ;;
  *) echo "no part $part"; exit 2 ;;
esac
echo "@@ end of $part: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
