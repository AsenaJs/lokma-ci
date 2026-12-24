#!/usr/bin/env bash
set -u

[ $# -ge 2 ] || { echo 'usage: exam/connections.sh <path of lokma> <system> [package of Linux from the same commit]' >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd -P)
program=$1
code=0
bash "$here/watch.sh" "$program" "$2" || code=$?
[ "$code" = 3 ] || exit "$code"
case $2 in macos-* | darwin-*) ;; *) exit 3 ;; esac
if [ ! -f "${3:-}" ]; then
  echo 'connections: not run, there is no Linux program of the same commit to compare with'
  exit 3
fi
other=$(mktemp -d "${EXAM_FOLDER:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}/hosts.XXXXXX") || exit 3
trap 'rm -rf "$other"' EXIT
tar -xzf "$3" -C "$other" || exit 3
code=0
"$program" "$here/hosts.ts" "$program" "$other/package/bin/lokma" "$here/hosts-looked-at.tsv" > "$other/said" || code=$?
{
  echo
  echo "## Connections, $2, by comparison"
  echo
  sed 's/^/- /' "$other/said"
} | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit "$code"
