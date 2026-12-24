#!/bin/sh
set -eu
engine=$1 package=$2 commit=$3 out=$4
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$out"
cp -R "$package" "$out/lokma"
cp -R "$engine" "$out/engine"
rm "$out/engine/READ-ME-FIRST.txt"
cp -R "$here/programs" "$out/programs"
cp "$here/whole.sh" "$out/run.sh"
cp "$here/READ-ME-WHOLE.txt" "$out/READ-ME-FIRST.txt"
echo "$commit" > "$out/commit.txt"
[ -f "$out/lokma/bin/lokma" ]
du -sh "$out"
