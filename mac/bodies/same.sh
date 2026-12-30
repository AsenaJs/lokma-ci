#!/bin/bash
program=$1 stock=$2 kept=$3
here=$(cd "$(dirname "$0")" && pwd)
export BUN_ENABLE_CRASH_REPORTING=0 NO_COLOR=1
machine() {
  echo "== machine: $(sysctl -n hw.model 2> /dev/null), $(sysctl -n machdep.cpu.brand_string 2> /dev/null), $(sysctl -n hw.ncpu 2> /dev/null) processors, $(($(sysctl -n hw.memsize 2> /dev/null || echo 0) >> 30)) GB, macOS $(sw_vers -productVersion 2> /dev/null) $(sw_vers -buildVersion 2> /dev/null), $(uname -r), $(uptime)"
}
machine
cc -O2 -w -o "$kept/one" "$here/one.c" || exit 2
cc -O2 -w -dynamiclib -o "$kept/trace.dylib" "$here/trace.c" || exit 2
within() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }
traced() { perl -e '$ENV{DYLD_INSERT_LIBRARIES} = shift; alarm shift; exec @ARGV or exit 127' "$kept/trace.dylib" "$@"; }
for who in "$program" "$stock"; do
  echo "== a planted wrong count in $([ "$who" = "$stock" ] && echo stock || echo lokma): $(PLANT=1 traced 60 "$who" "$here/same.mjs" 2>&1 | grep -c '^TRACE') lines of trace"
done
memory() { netstat -m 2> /dev/null | grep -i 'denied\|delayed\|drain\|total'; }
memory
for turn in $(seq "${TURNS:-30}"); do
  ways=$(for way in lokma stock c off; do echo "$RANDOM $way"; done | sort -n | cut -d' ' -f2)
  see=traced
  [ $((turn % 4)) != 0 ] || see=within
  for way in $ways; do
    case $way in
      lokma) said=$($see 60 "$program" "$here/same.mjs" 2>&1) ;;
      off) said=$(LOKMA_JIT=0 LOKMA_REHEARSE=0 $see 60 "$program" "$here/same.mjs" 2>&1) ;;
      stock) said=$($see 60 "$stock" "$here/same.mjs" 2>&1) ;;
      c) said=$(within 60 "$kept/one" 5 2>&1) ;;
    esac
    echo "$said" | sed "s/^/$way, turn $turn: /"
  done
done > "$kept/same.txt"
grep -v ': 0 of ' "$kept/same.txt" | cut -c1-300 | head -400
echo "== in all"
awk '/bodies wrong$/ { k = $1; w[k] += $4; a[k] += $6; t[k]++; if ($4) r[k]++ } END { for (k in w) print "== " k " " w[k] " of " a[k] " wrong, in " r[k] + 0 " of " t[k] " programs" }' "$kept/same.txt"
memory
machine
rm -f "$kept/one" "$kept/trace.dylib"
