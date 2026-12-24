#!/usr/bin/env bash
set -euo pipefail
[ $# = 2 ] || { echo 'usage: patch/source.sh <commit of AsenaJs/lokma, 40 digits> <new folder>   the engine, its glue and their tests' >&2; exit 2; }
git config --global core.autocrlf false
git config --global advice.detachedHead false
git init -q "$2"
cd "$2"
git remote add origin https://github.com/AsenaJs/lokma.git
git sparse-checkout set --no-cone /src/ /scripts/ /package.json /test/internal/ /test/v8/ '/test/*.ts' /test/js/third_party/wpt-testharness-shim.ts
git fetch -q --depth 1 --filter=blob:none origin "$1"
git checkout -q FETCH_HEAD
head=$(git rev-parse HEAD)
[ "$head" = "$1" ] || { echo "asked for $1, got $head" >&2; exit 1; }
echo "@@ $head head"
pins=$(sed -n '/^  nodejs: {/,/^  }/p' scripts/build/ci-images/spec.ts)
node=$(sed -n 's/^ *version: "\([0-9.]*\)",.*/\1/p' <<< "$pins")
case $(uname -sm) in
  "Linux x86_64") name=linux-x64 pin=linux-x64 ;;
  "Linux aarch64") name=linux-arm64 pin=linux-aarch64 ;;
  "Darwin arm64") name=darwin-arm64 pin=darwin-aarch64 ;;
esac
sum=$(sed -n "s/^ *\"$pin\": \"\([0-9a-f]*\)\",.*/\1/p" <<< "$pins")
[ -n "$node" ] && [ ${#sum} = 64 ] || { echo "scripts/build/ci-images/spec.ts does not pin Node as before" >&2; exit 1; }
cd "${RUNNER_TEMP:?}"
curl -sSfL -o node.tar.gz "https://nodejs.org/dist/v$node/node-v$node-$name.tar.gz"
echo "$sum *node.tar.gz" | shasum -a 256 -c - > /dev/null
tar -xzf node.tar.gz
echo "NODE_HEADERS=$RUNNER_TEMP/node-v$node-$name/include/node" >> "$GITHUB_ENV"
echo "$RUNNER_TEMP/node-v$node-$name/bin" >> "$GITHUB_PATH"
