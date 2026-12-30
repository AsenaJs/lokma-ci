#!/bin/bash
program=$1 stock=$2 kept=$3 rounds=${ROUNDS:-20}
here=$(cd "$(dirname "$0")" && pwd)
export BUN_ENABLE_CRASH_REPORTING=0 NO_COLOR=1
sw_vers 2> /dev/null | tr '\n' ' '; uname -srm
"$stock" -e 'const b = Buffer.alloc(4 * 2 ** 20); for (let i = 0; i < b.length; i += 8) b.write((i / 8).toString(36).padStart(7, "0") + "\n", i); await Bun.write(process.argv[1], b)' "$kept/right.bin"
for server in lokma stock; do
  binary=$program
  [ $server = lokma ] || binary=$stock
  "$binary" "$here/server.mjs" > "$kept/port" &
  child=$!
  for tick in $(seq 50); do [ -s "$kept/port" ] && break; sleep 0.1; done
  port=$(head -1 "$kept/port")
  for path in static fetch; do
    for client in lokma stock; do
      asker=$program
      [ $client = lokma ] || asker=$stock
      echo "== server $server, client $client, $path"
      perl -e 'alarm shift; exec @ARGV or exit 127' 120 "$asker" "$here/client.mjs" "$port" $path "$rounds" 2>&1 | cut -c1-400
    done
    echo "== server $server, client curl, $path"
    mkdir -p "$kept/curl"
    for round in $(seq "$rounds"); do
      seq 64 | xargs -P 64 -I{} curl -s -o "$kept/curl/{}" "http://127.0.0.1:$port/$path"
      for n in $(seq 64); do cmp -s "$kept/curl/$n" "$kept/right.bin" || { echo "  wrong"; [ -f "$kept/wrong.bin" ] || cp "$kept/curl/$n" "$kept/wrong.bin"; }; done
    done | sort | uniq -c
    echo "  $((rounds * 64)) asked"
  done
  kill $child
  wait $child 2> /dev/null
  rm -f "$kept/port"
done
rm -rf "$kept/curl"
