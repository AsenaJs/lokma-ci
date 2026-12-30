#!/bin/sh
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${OUT:-$here/out}
shards=${SHARDS:-8}
wrap=${WRAP-}
mkdir -p "$out"
[ -f "$here/key.pem" ] || openssl req -x509 -newkey rsa:2048 -nodes -keyout "$here/key.pem" -out "$here/cert.pem" -days 3650 -subj /CN=localhost -addext subjectAltName=DNS:localhost,IP:127.0.0.1 2> /dev/null
seq 0 $((shards - 1)) | xargs -P "${JOBS:-2}" -I% sh -c "$wrap python3 -I '$here/run.py' --shard %/$shards --out '$out' $* > '$out/shard-%.log' 2>&1 || echo 'shard % ended early'"
cat "$out"/shard-*.log | sort > "$out/all.tsv"
cut -f2,3 "$out/all.tsv" | sort | uniq -c
