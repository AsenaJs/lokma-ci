#!/usr/bin/env bash
set -euo pipefail

system=$1
out=$2
source=$3
commit=$(git -C "$source" rev-parse HEAD)
pack=$source/packages/lokma/pack.ts
extra=()
if grep -q -- 'commit:' "$pack"; then extra=(--commit "$commit"); fi
version=$(tr -d '"\n' < "$source/src/lokma/version.json")
stem=$(tr -d '@' < "$(dirname "$0")/../package-prefix" | tr / -)
main_stem=$(tr -d '@' < "$(dirname "$0")/../package-name" | tr / -)
made=$(mktemp -d)
mkdir -p "$out"
cat > "$made/stand-in.c" <<C
#include <stdio.h>
#include <string.h>
#include <unistd.h>
int main(int argc, char **argv) {
  if (argc == 2 && !strcmp(argv[1], "--version")) { puts("$version"); return 0; }
  argv[0] = "node";
  execvp("node", argv);
  return 127;
}
C
cc -O2 -o "$made/stand-in" "$made/stand-in.c"
printf '#!/bin/sh\nexit 1\n' > "$made/other"
for name in linux-x64 linux-arm64 darwin-arm64; do
  program=$made/other
  [ "$name" != "$system" ] || program=$made/stand-in
  ls "$out"/"$stem$name"-"$version".tgz > /dev/null 2>&1 || node "$pack" ${extra[@]+"${extra[@]}"} --system "$name" --binary "$program" --out "$out"
done
[ -f "$out/$main_stem-$version.tgz" ] || node "$pack" ${extra[@]+"${extra[@]}"} --out "$out"
