#!/bin/bash
usage='usage: pair-build.sh <folder of a field with stages, link-cmd.sh, b and rust> <stage>   as spikes/speed/build.sh, but the program goes to <folder>/out on the disk and is stripped, because /tmp/speed is for all'
F=/$(realpath --relative-to=/ "$(dirname "$0")/..")
[ $# -eq 2 ] || { echo "$usage" >&2; exit 2; }
export JIT_WORK=$(realpath "$1")
script=$(sed -e "s#^F=.*#F=$F#" -e 's#^out=.*#out=$W/out#' -e '/^used=/d' -e '/"\$used" -lt/d' "$F/build.sh")
grep -q '/tmp/speed/\$' <<< "$(grep -v '^The program\|^usage' <<< "$script")" && { echo "pair-build.sh: build.sh has changed" >&2; exit 1; }
bash -c "$script" build.sh "$2" plain || exit 1
llvm-strip "$JIT_WORK/out/program" || strip "$JIT_WORK/out/program"
ls -la "$JIT_WORK/out/program" | awk '{ print $5, "bytes, stripped" }'
