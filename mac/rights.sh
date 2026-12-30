#!/bin/bash
set -u
program=$1 source=$2 here=$(cd "$(dirname "$0")" && pwd) work=$(mktemp -d) wrong=0
cd "$work"
head=com.apple.security
rights() {
  echo '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>'
  for one in "$@"; do echo "<key>$head.$one</key><true/>"; done
  echo '</dict></plist>'
}
cat > hot.js <<'J'
const { Worker, isMainThread, parentPort } = require("node:worker_threads");
const step = (a, i) => (a * 31 + i) % 1000003;
let sum = 0;
for (let k = 0; k < 300; k++) for (let i = 0; i < 100; i++) sum = step(sum, i);
if (isMainThread) {
  const w = new Worker(__filename);
  w.on("message", other => console.log("hot", sum, sum === other));
} else parentPort.postMessage(sum);
J
cp "$program" ./delivered
echo 'const f = n => n * 2 + 1; let s = 0; for (let i = 0; i < 1e5; i++) s = f(s) % 1009; console.log("made", s, process.versions.jit)' > made.js
./delivered build --compile made.js --outfile made > build.txt 2>&1 || { cat build.txt; wrong=1; }
echo "--- what the package carries"
codesign -d -v --entitlements - ./delivered 2>&1
echo "--- what a compiled program carries"
codesign -d -v --entitlements - ./made 2>&1
rights > none.plist
rights cs.allow-jit > jit.plist
rights cs.allow-unsigned-executable-memory > unsigned.plist
rights cs.disable-executable-page-protection > pages.plist
rights cs.allow-jit cs.allow-unsigned-executable-memory > both.plist
rights app-sandbox > sandbox.plist
rights app-sandbox cs.allow-unsigned-executable-memory > sandbox-unsigned.plist
rights app-sandbox cs.allow-jit > sandbox-jit.plist
cp "$source/entitlements.plist" ours.plist
one() {
  local name=$1 wanted=$2 what file code out count
  shift 2
  for file in delivered made; do
    cp $file try-$file
    if [ $# -gt 0 ]; then codesign --force "$@" -s - try-$file 2> sign.txt || { cat sign.txt; wrong=1; }; fi
    codesign --verify --strict try-$file || wrong=1
    rm -f log
    code=0
    if [ $file = delivered ]; then
      what=$(perl -e 'alarm shift; exec @ARGV or exit 127' 30 ./try-$file -p process.versions.jit 2>&1)
      out=$(LOKMA_JIT_LOG=$PWD/log perl -e 'alarm shift; exec @ARGV or exit 127' 30 ./try-$file hot.js 2>&1) || code=$?
      [ "$out" = "hot 652930 true" ] || [ "$out" = "$plain" ] || wrong=1
    else
      out=$(LOKMA_JIT_LOG=$PWD/log perl -e 'alarm shift; exec @ARGV or exit 127' 30 ./try-$file 2>&1) || code=$?
      what=${out##* }
    fi
    count=$(grep -c . log 2> /dev/null || true)
    [ $code = 0 ] || wrong=1
    [ "$wanted" = any ] || [ "$what" = "$wanted" ] || wrong=1
    if [ "$what" = on ]; then [ "${count:-0}" -gt 0 ] || wrong=1; else [ "${count:-0}" = 0 ] || wrong=1; fi
    echo "| $name | $file | $code | $what | ${count:-0} | $out |"
  done
}
plain=$(LOKMA_JIT=0 ./delivered hot.js 2>&1)
echo "without the JIT: $plain"
echo "| signed | program | exit | JIT | functions | said |"
echo "|---|---|---:|---|---:|---|"
one 'as it is' on
one 'anew, no entitlements' on
one 'anew, no entitlements at all, forced' on --entitlements none.plist
one 'hardened, ours' on --options runtime --entitlements ours.plist
one 'hardened, no entitlements' any --options runtime
one 'hardened, empty list' any --options runtime --entitlements none.plist
one 'hardened, allow-jit' any --options runtime --entitlements jit.plist
one 'hardened, allow-unsigned-executable-memory' any --options runtime --entitlements unsigned.plist
one 'hardened, both' any --options runtime --entitlements both.plist
one 'hardened, disable-executable-page-protection' any --options runtime --entitlements pages.plist
one 'hardened, library, kill, no entitlements' any --options runtime,library,kill,hard
one 'app sandbox' any --entitlements sandbox.plist --identifier dev.lokma.try
one 'app sandbox, hardened' any --options runtime --entitlements sandbox.plist --identifier dev.lokma.try
one 'app sandbox, hardened, unsigned memory' any --options runtime --entitlements sandbox-unsigned.plist --identifier dev.lokma.try
one 'app sandbox, hardened, allow-jit' any --options runtime --entitlements sandbox-jit.plist --identifier dev.lokma.try
echo "--- sandbox-exec, no right to change memory"
printf '(version 1)(allow default)(deny dynamic-code-generation)\n' > deny.sb
sandbox-exec -f deny.sb ./delivered -p '`${process.versions.jit} ${(() => { let s = 0; for (let i = 0; i < 1e5; i++) s += i % 3; return s; })()}`'
echo "exit $?"
log show --last 5m --style compact --predicate 'eventMessage CONTAINS "try-" AND (eventMessage CONTAINS[c] "sign" OR eventMessage CONTAINS[c] "exec")' 2> /dev/null | tail -20 | cut -c1-300
echo "@@ rights: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
