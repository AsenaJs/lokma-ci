#!/bin/bash
usage='usage: run.sh <attack program of attack-unit> [first] [last]   random.js and fixed.js in the engine alone. Builds with attack-unit/build.sh: 30 seconds each.
  spikes/speed/attack-unit/build.sh <stage with 0098>/quickjs /tmp/speed/a/known;  the same with a copy that plant.py has changed, to /tmp/speed/a/knownp'
cd "$(dirname "$0")/../../.." || exit 1
. tools/env.sh
program=${1:?$usage}; export ASAN_OPTIONS=quarantine_size_mb=16:hard_rss_limit_mb=700:detect_leaks=0 LIMIT_MEMORY=900M LIMIT_SECONDS=50 PARTS=1 CALLS_BEFORE=${CALLS_BEFORE:-1}
SCRIPT=$PWD/spikes/speed/attack-known/fixed.js FIRST=1 COUNT=1 tools/limited run "$program" 2>&1 | tail -4 | cut -c1-300
for f in $(seq "${2:-1}" 20 "${3:-100}"); do
  said=$(SCRIPT=$PWD/spikes/speed/attack-known/random.js FIRST=$f COUNT=20 tools/limited run "$program" 2>&1)
  if grep -q 'every call reached' <<< "$said" && grep -q ' 0 failures' <<< "$said"; then echo "$f right"; else echo "$f OTHER: $(grep -v '^[0-9]* -\?[0-9]*$' <<< "$said" | head -8 | cut -c1-300)"; fi
done
