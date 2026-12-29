#!/usr/bin/env bash
set -euo pipefail

system=$1
unpack() {
  mkdir -p "$2"
  tar -xzf "$1" -C "$2"
}
unpack "$(ls packed/*"${system/macos/darwin}"*.tgz)" unpacked
program=$PWD/unpacked/package/bin/lokma
ls -l "$program"
"$program" --revision
sum_of() {
  { sha256sum "$1" 2> /dev/null || shasum -a 256 "$1"; } | cut -d ' ' -f 1
}
before=$(sum_of "$program")
worst=0
kept=$PWD/kept-lokma
cp "$program" "$kept"
part() {
  local code=0
  echo "::group::$*"
  "$@" || code=$?
  if [ "$(sum_of "$program")" != "$before" ]; then
    echo "$2 has left another program in the place of lokma"
    cp "$kept" "$program"
    code=1
  fi
  echo "::endgroup::"
  echo "exit $code: $2"
  case $code in
    0) ;;
    3) [ "$worst" != 0 ] || worst=3 ;;
    *) worst=1 ;;
  esac
}
case $system in macos-*) part bash ci/release/macos.sh proof "$program" ;; esac
part bash ci/exam/run.sh "$program" "$system"
case $system in linux-*) part bash ci/exam/containers.sh "$program" "$system" ;; esac
part bash ci/exam/connections.sh "$program" "$system" "$(ls beside/*linux-arm64*.tgz 2> /dev/null || true)"
source=source/src/lokma
mkdir -p "$source/tests"
from=https://raw.githubusercontent.com/AsenaJs/lokma/${COMMIT:-lokma}/src/lokma
if curl -sSfL --retry 6 --retry-delay 20 -o "$source/tests/stranger.sh" "$from/tests/stranger.sh" && curl -sSfL --retry 6 --retry-delay 20 -o "$source/version.json" "$from/version.json"; then
  mkdir -p stranger
  cp "$program" stranger/lokma
  part bash "$source/tests/stranger.sh" "$PWD/stranger/lokma"
else
  echo "stranger.sh is not in this source"
  [ "$worst" != 0 ] || worst=3
fi
main=$(ls packed/asenajs-lokma-[0-9]*.tgz 2> /dev/null || true)
if [ -n "$main" ]; then
  unpack "$main" main
elif [ -n "${COMMIT:-}" ]; then
  mkdir -p main/package
  curl -sSfL -o main/package/README.md "https://raw.githubusercontent.com/AsenaJs/lokma/$COMMIT/packages/lokma/README.md" || true
fi
if [ -s main/package/README.md ]; then
  counted=$worst
  part bash ci/exam/claims.sh "$program" "$system" main/package/README.md
  if tr '\n' ' ' < main/package/README.md | grep -Eq 'not +published'; then
    echo "this README says that Lokma is not published, so it is not the one of a release: its claims are reported above and not counted. publish/check.py refuses it"
    worst=$counted
  fi
else
  echo "the README of the package is not there, its claims were not measured"
  [ "$worst" != 0 ] || worst=3
fi
exit "$worst"
