#!/bin/bash
usage='usage: slot.sh check.sh <folder quickjs of a stage> <new folder in memory>   whether the harness notices a script that is worth nothing: each must end with the exit code beside it'
cd "$(dirname "$0")/../../.." || exit 1
. tools/env.sh
from=${1:?$usage} work=${2:?$usage}; mkdir "$work" || exit 1; work=$(realpath "$work"); trap 'rm -rf "${work:?}"' EXIT
spikes/speed/attack-unit/build.sh "$from" "$work" > "$work/build.log" 2>&1 || { tail -5 "$work/build.log"; exit 1; }
export FIRST=1 COUNT=1 PARTS=1 CALLS_BEFORE=1 LIMIT_MEMORY=400M LIMIT_SECONDS=20 ASAN_OPTIONS=detect_leaks=0:quarantine_size_mb=16 SCRIPT=$work/script.js; bad=0
try() { printf '%s\n' "$3" > "$SCRIPT"; said=$(env ${4:-A=1} tools/limited run "$work/attack" 2>&1); code=$?; if [ "$code" = "$2" ]; then echo "ok    $1: exit $code"; else echo "WRONG $1: exit $code instead of $2: $(tail -3 <<< "$said" | tr '\n' ' ' | cut -c1-200)"; bad=1; fi; }
try "a script that prints" 0 'console.log("right");'
try "one that prints behind a pause" 0 'await 0; console.log("right");'
try "one that throws at its first line" 1 'throw new Error("no");'
try "one that throws after it has printed" 1 'console.log("half"); null.x;'
try "one that throws behind a pause" 1 'console.log("half"); await 0; throw new Error("no");'
try "one that cannot be read" 1 'const a = 1; const a = 2;'
try "one that prints nothing" 1 'let a = 1;'
try "one that waits for ever" 1 'console.log("half"); await new Promise(() => {});'
try "stops: one that throws before the stop" 1 'throw new Error("no");' POLLS=1000000
try "stops: one that is stopped" 0 'for (;;) (() => 1)();' POLLS=3
try "stops: one that ends before the stop, so nothing was stopped" 1 'console.log("right");' POLLS=1000000
try "stops: a text that cannot be read, behind a script that was stopped" 0 'if (process.argv[2] === "1") { await 0; for (;;) (() => 1)(); } try { new Function("a b"); } catch { console.log("caught"); }' "POLLS=9 PARTS=2"
[ $bad = 0 ] && echo "the harness notices all of them"; exit $bad
