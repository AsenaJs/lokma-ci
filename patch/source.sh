#!/usr/bin/env bash
set -euo pipefail
[ $# = 2 ] || { echo 'usage: patch/source.sh <commit of AsenaJs/lokma, 40 digits> <new folder>   the engine, its glue and their tests' >&2; exit 2; }
git config --global core.autocrlf false
git config --global advice.detachedHead false
git init -q "$2"
cd "$2"
git remote add origin https://github.com/AsenaJs/lokma.git
git sparse-checkout set --no-cone /src/quickjs/ /src/lokma/ /src/codegen/ /src/jsc/bindings/ErrorCode.ts /src/jsc/bindings/js_classes.ts /src/runtime/napi/ /scripts/build/ /src/js/builtins.d.ts /test/v8/v8-module/
git fetch -q --depth 1 --filter=blob:none origin "$1"
git checkout -q FETCH_HEAD
head=$(git rev-parse HEAD)
[ "$head" = "$1" ] || { echo "asked for $1, got $head" >&2; exit 1; }
echo "@@ $head head"
