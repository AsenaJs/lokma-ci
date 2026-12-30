#!/usr/bin/env bash
set -uo pipefail

lokma=${1:?the path of lokma}
rights=${2:?the path of entitlements.plist}
older=${3:-}
work=$(mktemp -d)
cd "$work" || exit 1
wrong=0

cat > hot.js <<'T'
function count(n) {
  let sum = 0;
  for (let i = 0; i < n; i++) sum = (sum * 31 + i) % 1000003;
  return sum;
}
console.log("load", count(20_000_000));
T
cat > server.ts <<'T'
const server = Bun.serve({ port: 0, fetch: () => new Response("served") });
console.log(await (await fetch(server.url)).text());
await server.stop(true);
T

try() {
  local what=$1 file=$2 wanted=$3 copy said code=0
  shift 3
  copy=$file-again
  rm -f "$copy"
  cp "$file" "$copy"
  if ! said=$(codesign --force "$@" --sign - "$copy" 2>&1); then
    echo "WRONG   $what: cannot be signed again: $said"
    wrong=1
    return
  fi
  if ! said=$(codesign --verify --strict "$copy" 2>&1); then
    echo "WRONG   $what: the new signature is not right: $said"
    wrong=1
    return
  fi
  said=$(perl -e 'alarm 60; exec @ARGV' "./$copy" 2>&1) || code=$?
  if [ "$code" = 0 ] && [ "$said" = "$wanted" ]; then
    echo "ok      $what"
  else
    echo "WRONG   $what: code $code: $said"
    wrong=1
  fi
}

both() {
  try "$1, signed again" "$2" "$3"
  try "$1, signed again with the hardened runtime and our rights" "$2" "$3" --options runtime --entitlements "$rights"
}

make() {
  "$1" build --compile "${@:4}" "$2" --outfile "$3" > made.txt 2>&1 || { echo "WRONG   $3 does not build: $(cat made.txt)"; wrong=1; }
}

for one in "hot.js|load 936082" "server.ts|served"; do
  program=${one%%|*} wanted=${one#*|} name=${one%%.*}
  make "$lokma" "$program" "$name-sealed" --sealed
  make "$lokma" "$program" "$name-uncut" --sealed --no-cut
  make "$lokma" "$program" "$name-plain"
  for kind in sealed uncut plain; do both "$name $kind" "$name-$kind" "$wanted"; done
done

cp "$lokma" lokma-itself
cp lokma-itself lokma-itself-again
for more in "" "--options runtime --entitlements $rights"; do
  if said=$(codesign --force $more --sign - lokma-itself-again 2>&1) && said=$(codesign --verify --strict lokma-itself-again 2>&1); then
    if said=$(./lokma-itself-again build --compile --sealed hot.js --outfile from-again 2>&1) && [ "$(./from-again)" = "load 936082" ]; then
      echo "ok      lokma itself, signed again ${more:0:17}, cuts a program that runs: $(stat -f %z from-again) bytes"
    else
      echo "WRONG   lokma itself, signed again ${more:0:17}: $said"
      wrong=1
    fi
  else
    echo "WRONG   lokma itself cannot be signed again ${more:0:17}: $said"
    wrong=1
  fi
done

if [ -n "$older" ]; then
  echo "for comparison, a file with a hole behind its exported names, from an older lokma:"
  before=$wrong
  make "$older" hot.js old-sealed --sealed
  both "hot sealed, older" old-sealed "load 936082"
  wrong=$before
fi
exit "$wrong"
