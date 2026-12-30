#!/usr/bin/env bash
set -uo pipefail
lokma=${1:?the path of lokma} bun=${2:?the path of the stock bun} program=${3:?the program}
work=$(mktemp -d)
cp "$program" "$work/b40.ts"
sed 's#^const watcher#await Bun.sleep(500);\nconst watcher#' "$program" > "$work/paused.ts"
cd "$work" || exit 1
for name in b40 paused; do
  "$lokma" build --compile --sealed "$name.ts" --outfile "$name-cut" > /dev/null 2>&1
  "$lokma" build --compile --sealed --no-cut "$name.ts" --outfile "$name-whole" > /dev/null 2>&1
  for kind in cut whole bun; do
    for _ in $(seq 30); do
      if [ "$kind" = bun ]; then said=$("$bun" --no-install "$name.ts" 2> /dev/null); else said=$("./$name-$kind" 2> /dev/null); fi
      echo "code $?, first event: $said"
    done | sort | uniq -c | sed "s/^/$name $kind:/"
  done
done
