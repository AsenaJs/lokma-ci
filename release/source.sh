#!/usr/bin/env bash
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
commit=$1
target=$2

git config --global advice.detachedHead false
git init -q "$target"
cd "$target"
git remote add origin https://github.com/AsenaJs/lokma.git
git sparse-checkout set --no-cone '/*' '!/test/aot/parallel/' '!/test/aot/parallel-test-runs/' '!/test/aot/ir/' '!/test/aot/fuzz/' '!/test/aot/from-source/' '!/bench/'
git fetch -q --depth 1 --filter=blob:none origin "$commit"
git checkout -q FETCH_HEAD
git log -1 --format='source %H%n%s'
python3 -I "$here/stamp.py" "$PWD"
