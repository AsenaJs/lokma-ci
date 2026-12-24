#!/usr/bin/env bash
set -euo pipefail

system=$1
need=$2
unpack() {
  mkdir -p "$2"
  tar -xzf "$1" -C "$2"
}
unpack "$(ls packed/*"${system/macos/darwin}"*.tgz)" unpacked
program=$PWD/unpacked/package/bin/lokma
ls -l "$program"
"$program" --revision
worst=0
part() {
  local code=0
  echo "::group::$*"
  "$@" || code=$?
  echo "::endgroup::"
  echo "exit $code: $1 $2"
  case $code in
    0) ;;
    3) [ "$worst" != 0 ] || worst=3 ;;
    *) worst=1 ;;
  esac
}
case $system in macos-*) part bash ci/release/macos.sh proof "$program" ;; esac
part bash ci/exam/run.sh "$program" "$system"
case $system in linux-*) part bash ci/exam/containers.sh "$program" "$system" ;; esac
main=$(ls packed/lokma-[0-9]*.tgz 2> /dev/null || true)
if [ -n "$main" ]; then
  unpack "$main" main
elif [ -n "${COMMIT:-}" ]; then
  mkdir -p main/package
  curl -sSfL -o main/package/README.md "https://raw.githubusercontent.com/AsenaJs/lokma/$COMMIT/packages/lokma/README.md" || true
fi
if [ -s main/package/README.md ]; then
  part bash ci/exam/claims.sh "$program" "$system" main/package/README.md
elif [ "$need" = must ]; then
  echo "the README of the package is not there, its claims were not measured"
  [ "$worst" != 0 ] || worst=3
fi
exit "$worst"
