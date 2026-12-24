#!/usr/bin/env bash
set -eu

[ $# = 2 ] || { echo 'usage: exam/watch.sh <path of lokma> <linux-x64 | linux-arm64 | darwin-arm64>' >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd -P)
program=$(cd "$(dirname "$1")" && pwd -P)/$(basename "$1")
case $(uname -s) in
  Darwin) exec python3 -I "$here/watch.py" "$program" "$2" ;;
esac
if unshare -rnm true 2> /dev/null; then
  exec unshare -rnm python3 -I "$here/watch.py" "$program" "$2"
elif [ "${GITHUB_ACTIONS:-}" = true ]; then
  exec sudo -n --preserve-env=GITHUB_STEP_SUMMARY,RUNNER_TEMP env "PATH=$PATH" unshare -nm python3 -I "$here/watch.py" "$program" "$2"
fi
echo 'watch: not run, this system gives no network of its own' >&2
exit 3
