#!/bin/bash
set -u
binary=$1
shift
for attempt in 1 2 3; do
  env -u PWD -u OLDPWD -u SHLVL -u _ bun /work/tools/run-tests.ts "$binary" --resume --width "$WIDTH" --only /work/out/part.list --out /work/out/part.tsv --failures /work/out/failures.tsv "$@"
  if [ -s /work/out/part.tsv.done ]; then
    missing=$(grep -vxFf /work/out/part.tsv.done /work/out/part.list | grep -c .)
  else
    missing=$(grep -c . /work/out/part.list)
  fi
  echo "attempt $attempt: $missing files of the part have no result"
  [ "$missing" -gt 0 ] || break
done
