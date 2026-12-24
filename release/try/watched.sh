#!/usr/bin/env bash
set -uo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
cp "$here/release/try/watch-new.py" "$here/exam/watch.py"
bash "$here/exam/watch.sh" "$1" macos-arm64
code=$?
echo "exit $code"
exit $code
