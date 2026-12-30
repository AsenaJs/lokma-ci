#!/bin/bash
usage='usage: run.sh <folder for the outputs> <script> [arguments]   runs a script of this folder with the url of the database in the stock bun, in the release without and with the patches (BEFORE, AFTER), and compares. The script has to print "the last line". JIT=0 or 1 for the two releases. SECONDS_FOR_EACH=50'
cd "$(dirname "$0")/../../.." || exit 1
. tools/env.sh; ulimit -c 0
to=${1:?$usage} script=${2:?$usage}; shift 2; mkdir -p "$to"
export BUN_ENABLE_CRASH_REPORTING=0 ASENA_BENCHMARK=${ASENA_BENCHMARK:-$HOME/Desktop/workpsace/benchmark} LIMIT_MEMORY=${MEMORY:-900M} LIMIT_SECONDS=${SECONDS_FOR_EACH:-50}
BEFORE=${BEFORE:-.cache/joined-release-rehearsal/bun} AFTER=${AFTER:-.cache/joined-release-rehearsal-rust/bun} name=$(basename "$script" .mjs)${NAME:+.$NAME}
url=$(tools/limited run bun -e 'console.log((await import(process.env.ASENA_BENCHMARK + "/tools/db.ts")).url())'); [ -n "$url" ] || { echo "no database"; exit 1; }
for how in bun before after; do
  case $how in bun) program=bun ;; before) program=$BEFORE ;; after) program=$AFTER ;; esac
  if [ $how != bun ] && [ -n "$JIT" ]; then export LOKMA_JIT=$JIT; else unset LOKMA_JIT; fi
  tools/limited run "$program" "spikes/speed/attack-sql/$script" "$url" "$@" > "$to/$name.$how" 2> "$to/$name.$how.err"; code=$?
  echo "$name, $how: exit $code, $(wc -l < "$to/$name.$how") lines, last line $(grep -c '^the last line' "$to/$name.$how"), $(diff "$to/$name.bun" "$to/$name.$how" | grep -c '^>') differ from the stock bun, $(grep -c 'ODD\|WRONG' "$to/$name.$how") odd $(grep -m1 -aE 'panic|Segm|SIG|abort|dumped' "$to/$name.$how.err" | cut -c1-120)"
done
