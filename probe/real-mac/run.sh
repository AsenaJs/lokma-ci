#!/bin/sh
cd "$(dirname "$0")" || exit 1
rm -rf work && mkdir work || exit 1
exec 3> result.txt
say() { echo "$1"; echo "$1" >&3; }
wrong=
bad() { say "  WRONG  $1"; wrong=1; }

chmod +x engine engine-entitled engine-far
[ "$(uname -s)" != Darwin ] || xattr -dr com.apple.quarantine . 2> /dev/null

virtual=$(sysctl -n kern.hv_vmm_present 2> /dev/null || echo "?")
say "Lokma's machine code on a Mac: $(cat commit.txt)"
say "Chip: $(sysctl -n machdep.cpu.brand_string 2> /dev/null || uname -m)"
say "System: $(sw_vers -productVersion 2> /dev/null || uname -s), virtual: $virtual"
echo "This takes about a minute."

pids=
start() {
  name=$1 calls=$2
  shift 2
  (
    LOKMA_JIT=$calls LOKMA_JIT_LOG="work/$name.log" "$@" > "work/$name.out" 2> "work/$name.err" &
    program=$!
    (sleep 150; kill -9 $program) > /dev/null 2>&1 &
    watch=$!
    wait $program
    echo $? > "work/$name.end"
    pkill -P $watch 2> /dev/null
    kill $watch 2> /dev/null
  ) 2> /dev/null &
  pids="$pids $!"
}
ready() { for pid in $pids; do wait "$pid"; done; pids=; }

for program in engine engine-entitled engine-far; do
  for calls in 0 1 40; do start "checks.$program.$calls" $calls ./$program checks.mjs; done
  ready
done
for calls in 0 1 40; do start "random.engine.$calls" $calls ./engine -I before.js random.js 0 1500; done
ready

compare() {
  name=$1 what=$2 least=$3
  for calls in 0 1 40; do
    end=$(cat "work/$name.$calls.end" 2> /dev/null || echo none)
    [ "$end" = 0 ] || bad "$what, LOKMA_JIT=$calls: ended with $end: $(tail -1 "work/$name.$calls.err" | cut -c1-200)"
  done
  lines=$(wc -l < "work/$name.0.out" | tr -d ' ')
  [ "$lines" -ge "$least" ] || bad "$what: the interpreter wrote only $lines lines"
  for calls in 1 40; do
    count=$(grep -c . "work/$name.$calls.log" 2> /dev/null || :)
    if ! cmp -s "work/$name.0.out" "work/$name.$calls.out"; then bad "$what, LOKMA_JIT=$calls: another result than the interpreter"
    elif [ "${count:-0}" -lt 100 ]; then bad "$what, LOKMA_JIT=$calls: only ${count:-0} functions became machine code"
    else say "  ok     $what, LOKMA_JIT=$calls: the same as the interpreter, $count functions as machine code"; fi
  done
}
compare checks.engine "loops, many functions, threads" 9
compare checks.engine-entitled "the same, signed like lokma" 9
compare checks.engine-far "the same, code far from the engine" 9
compare random.engine "1,500 random programs" 1500
[ ! -s work/checks.engine.0.log ] || bad "LOKMA_JIT=0 made machine code"
say "  time   $(awk -F '\t' 'NF >= 8 { n++; t += $NF } END { if (n) printf "%d functions translated, %.1f microseconds each", n, t / n / 1000 }' work/checks.engine.40.log)"

if [ -n "$wrong" ]; then last="WRONG: please send back the file result.txt"
elif [ "$virtual" = 0 ]; then last="RIGHT: a real Mac runs Lokma's machine code"
else last="RIGHT, but this is not a real Mac"; fi
say "$last"
[ -z "$wrong" ]
