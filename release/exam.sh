#!/usr/bin/env bash
set -euo pipefail

system=$1
need=$2
package=$(ls packed/*"${system/macos/darwin}"*.tgz)
mkdir -p unpacked
tar -xzf "$package" -C unpacked
program=$PWD/unpacked/package/bin/lokma
ls -l "$program"
"$program" --revision
if [ ! -f ci/exam/run.sh ]; then
  echo "there is no exam yet"
  [ "$need" != must ]
  exit
fi
bash ci/exam/run.sh "$program" "$system"
