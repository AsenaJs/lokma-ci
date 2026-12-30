#!/bin/sh
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${OUT:-$here/out}
run=${RUN:-$here/run.sh}
seed=${SEED:-5}
mkdir -p "$out"
python3 "$here/make-intl.py" "$seed" "${INTL:-400}" "$out/intl.gen"
python3 "$here/make-calls.py" "$here/m-members.gen" "$out/calls.gen"
OUT=$out/set SHARDS=18 "$run"
OUT=$out/mix SHARDS=12 "$run" --mix "${MIX:-300}" --seed "$seed" --no-stock
OUT=$out/intl SHARDS=12 "$run" "$out/intl.gen" --no-stock
OUT=$out/members SHARDS=16 "$run" "$here/m-members.gen" --no-stock
OUT=$out/calls SHARDS=10 "$run" "$out/calls.gen" --no-stock
python3 "$here/lines.py" "$out/calls"
echo "to look at:"
awk -F'\t' '$2 == "SILENT" || $2 == "STDERR" || $2 == "refused" { print FILENAME, $1, $2, $4 }' "$out"/set/all.tsv "$out"/mix/all.tsv "$out"/intl/all.tsv "$out"/members/all.tsv
