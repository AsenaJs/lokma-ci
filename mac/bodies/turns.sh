#!/bin/bash
program=$1 stock=$2 kept=$3
here=$(cd "$(dirname "$0")" && pwd)
export BUN_ENABLE_CRASH_REPORTING=0 NO_COLOR=1
sw_vers 2> /dev/null | tr '\n' ' '; uname -srm
cc -O2 -w -o "$kept/kernel" "$here/kernel.c" || exit 2
within() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }
pair() {
  local server=$1 client=$2 binary asker
  binary=$stock asker=$stock
  [ $server = lokma ] && binary=$program
  [ $client = lokma ] && asker=$program
  rm -f "$kept/port"
  "$binary" "$here/server.mjs" > "$kept/port" &
  local child=$!
  for tick in $(seq 50); do [ -s "$kept/port" ] && break; sleep 0.1; done
  echo "server $server, client $client: $(within 60 "$asker" "$here/client.mjs" "$(head -1 "$kept/port")" static 5 2>&1 | tail -1)"
  kill $child
  wait $child 2> /dev/null
}
orders=("lokma,lokma stock,stock lokma,stock stock,lokma" "stock,stock stock,lokma lokma,lokma lokma,stock" "lokma,stock lokma,lokma stock,lokma stock,stock" "stock,lokma lokma,stock stock,stock lokma,lokma")
for turn in 0 1 2 3 4 5 6 7; do
  within 60 "$kept/kernel" 5
  for one in ${orders[$((turn % 4))]}; do pair ${one/,/ }; done
done | tee "$kept/turns.txt"
echo "== in all"
awk '/^server/ { k = $1 " " $2 " " $3 " " $4; w[k] += $5; a[k] += $7 } /C program/ { w["the C program"] += $3; a["the C program"] += $5 } END { for (k in w) print "== " k " " w[k] " of " a[k] " wrong" }' "$kept/turns.txt"
rm -f "$kept/kernel" "$kept/port"
