#!/usr/bin/env bash
set -eu

[ $# = 3 ] || {
  echo 'usage: exam/claims.sh <path of lokma> <linux-x64 | linux-arm64 | darwin-arm64> <README.md of the package>' >&2
  exit 2
}
exec python3 -I "$(dirname "$0")/claims.py" "$@"
