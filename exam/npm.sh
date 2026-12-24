#!/usr/bin/env bash
set -uo pipefail

[ $# = 2 ] || { echo "usage: npm.sh <folder with the .tgz files> <linux-x64 | linux-arm64 | macos-arm64>" >&2; exit 2; }
files=$1
system=$2
here=$(cd "$(dirname "$0")" && pwd)
case $system in
  linux-x64 | linux-arm64) package=$system ;;
  macos-arm64) package=darwin-arm64 ;;
  *) echo "no system: $system" >&2; exit 2 ;;
esac

name=$(cat "$here/../package-name")
main=$(ls "$files/$(echo "${name#@}" | tr / -)"-[0-9]*.tgz) || exit 1
version=$(tar -xzOf "$main" package/package.json | node -p 'JSON.parse(require("fs").readFileSync(0)).version') || exit 1
prefix=$(cat "$here/../package-prefix")
stem=$(echo "${prefix#@}" | tr / -)
for other in linux-x64 linux-arm64 darwin-arm64; do
  [ -f "$files/$stem$other-$version.tgz" ] || { echo "not there: $files/$stem$other-$version.tgz" >&2; exit 1; }
done

work=$(mktemp -d)
export HOME="$work/home" npm_config_cache="$work/npm-cache" npm_config_audit=false npm_config_fund=false npm_config_update_notifier=false
export YARN_ENABLE_IMMUTABLE_INSTALLS=false YARN_ENABLE_TELEMETRY=0 YARN_ENABLE_GLOBAL_CACHE=false
export PNPM_HOME="$work/pnpm-home" XDG_DATA_HOME="$work/data" XDG_CACHE_HOME="$work/cache"
mkdir -p "$HOME"
python3 -I "$here/npm-registry.py" "$files" "$work/port" &
server=$!
trap 'kill "$server" 2> /dev/null' EXIT
for i in $(seq 100); do
  [ -s "$work/port" ] && break
  sleep 0.1
done
registry="http://127.0.0.1:$(cat "$work/port")/"
unset NPM_CONFIG_REGISTRY
export npm_config_registry="$registry" npm_config_offline=false
export YARN_NPM_REGISTRY_SERVER="${registry%/}" YARN_UNSAFE_HTTP_WHITELIST=127.0.0.1
table="$work/table.md"
printf '| Node | installer | install scripts | start | hello | exit code | signal | --version | without the system package |\n|---|---|---|---|---|---|---|---|---|\n' > "$table"
wrong=0
skipped=0
started_path=$PATH

tool() {
  local key=$1 line name ver sum entry folder base got
  folder="$work/tools/$key"
  line=$(grep "^$key " "$here/npm-tools.txt") || return 1
  read -r _ name ver sum entry <<< "$line"
  if [ ! -f "$folder/$entry" ]; then
    mkdir -p "$folder"
    base=${name##*/}
    curl -sSfL --retry 3 -o "$folder.tgz" "https://registry.npmjs.org/$name/-/$base-$ver.tgz" || return 1
    got="sha512-$(openssl dgst -sha512 -binary "$folder.tgz" | openssl base64 -A)"
    [ "$got" = "$sum" ] || { echo "$name $ver has the sum $got, pinned is $sum" >&2; return 1; }
    tar -xzf "$folder.tgz" -C "$folder" || return 1
  fi
  echo "$folder/$entry"
}

node_of() {
  local found
  found=$(ls -d "${RUNNER_TOOL_CACHE:-/nowhere}/node/$1".*/*/bin 2> /dev/null | sort -V | tail -n 1)
  [ -n "$found" ] && [ -x "$found/node" ] && echo "$found"
}

install_with() {
  local installer=$1 scripts=$2 program flag=
  local manifest="\"name\":\"try\",\"version\":\"1.0.0\",\"private\":true,\"dependencies\":{\"$name\":\"$version\"}"
  case $installer in
    npm)
      echo "{$manifest}" > package.json
      if [ "$scripts" = with ]; then
        npm install --ignore-scripts=false --dangerously-allow-all-scripts
      else
        npm install --ignore-scripts
      fi
      ;;
    pnpm9 | pnpm10)
      program=$(tool "$installer") || return 1
      local built=
      if [ "$installer" = pnpm10 ] && [ "$scripts" = with ]; then built=",\"pnpm\":{\"onlyBuiltDependencies\":[\"$name\"]}"; fi
      echo "{$manifest$built}" > package.json
      [ "$scripts" = with ] || flag=--ignore-scripts
      node "$program" install --no-frozen-lockfile --store-dir "$work/pnpm-store-$installer-$major-$scripts" $flag
      ;;
    yarn1)
      program=$(tool "$installer") || return 1
      echo "{$manifest}" > package.json
      [ "$scripts" = with ] || flag=--ignore-scripts
      node "$program" install --cache-folder "$work/yarn1-cache-$major-$scripts" $flag
      ;;
    yarn4)
      program=$(tool "$installer") || return 1
      echo "{$manifest}" > package.json
      : > yarn.lock
      if [ "$scripts" = with ]; then YARN_ENABLE_SCRIPTS=true node "$program" install; else YARN_ENABLE_SCRIPTS=false node "$program" install; fi
      ;;
  esac
}

start() {
  if [ "$installer" = yarn4 ]; then
    node "$(tool yarn4)" lokma "$@"
  else
    ./node_modules/.bin/lokma "$@"
  fi
}

check() {
  if [ "$1" = "$2" ]; then echo ok; else echo "wrong: $3" >&2; echo WRONG; fi
}

signal_test() {
  local pid i code
  ./node_modules/.bin/lokma -e 'process.on("SIGTERM", () => process.exit(42)); console.log("ready"); setInterval(() => {}, 1000)' > signal.log 2>&1 &
  pid=$!
  for i in $(seq 200); do
    grep -q ready signal.log && break
    sleep 0.1
  done
  kill -TERM "$pid"
  for i in $(seq 100); do
    kill -0 "$pid" 2> /dev/null || break
    sleep 0.1
  done
  kill -KILL "$pid" 2> /dev/null
  wait "$pid"
  code=$?
  check "$code" 42 "after SIGTERM the status is $code, $(cat signal.log)"
}

one() {
  local major=$1 scripts=$3 kind=script expected=script hello exit_code signal printed missing got code folder
  installer=$2
  folder="$work/try/$major-$installer-$scripts"
  mkdir -p "$folder" && cd "$folder" || return
  echo "::group::Node $major, $installer, $scripts install scripts"
  node --version
  if ! install_with "$installer" "$scripts" > install.log 2>&1; then
    tail -30 install.log
    echo "::endgroup::"
    echo "| $major | $installer | $scripts | install WRONG | - | - | - | - | - |" >> "$table"
    wrong=1
    cd "$work" && return
  fi
  tail -5 install.log
  if [ "$installer" != yarn4 ] && [ "$(head -c 2 node_modules/$name/bin/lokma)" != '#!' ]; then kind=direct; fi
  [ "$installer" = npm ] && [ "$scripts" = with ] && expected=direct
  [ "$kind" = "$expected" ] || { echo "the start is $kind, expected $expected" >&2; kind="$kind WRONG"; }
  got=$(start -e 'console.log("hello")' 2> start.log)
  hello=$(check "$got" hello "hello printed '$got' $(cat start.log)")
  start -e 'process.exit(7)' > /dev/null 2>&1
  code=$?
  exit_code=$(check "$code" 7 "process.exit(7) gave $code")
  if [ "$installer" = yarn4 ]; then signal=-; else signal=$(signal_test); fi
  got=$(start --version 2> start.log)
  printed=$(check "$got" "$version" "--version printed '$got', the package is $version $(cat start.log)")
  missing=-
  if [ "$scripts" = without ]; then
    find . -type f -path "*/node_modules/$prefix$package/package.json" > found.log
    while read -r file; do rm -rf "$(dirname "$file")"; done < found.log
    got=$(start --version 2>&1)
    code=$?
    case $got in
      *"is not installed"*) [ "$code" != 0 ] && missing=ok || { echo "the message came with status 0" >&2; missing=WRONG; } ;;
      *) echo "without the system package: status $code, $got" >&2; missing=WRONG ;;
    esac
  fi
  echo "::endgroup::"
  local row="| $major | $installer | $scripts | $kind | $hello | $exit_code | $signal | $printed | $missing |"
  case $row in *WRONG*) wrong=1 ;; esac
  echo "$row" >> "$table"
  cd "$work" || exit 1
}

if [ "$system" = linux-x64 ]; then
  majors="18 20 22 24"
  installers="npm pnpm9 pnpm10 yarn1 yarn4"
else
  majors="own"
  installers="npm"
fi

for major in $majors; do
  PATH=$started_path
  if [ "$major" != own ]; then
    if folder=$(node_of "$major"); then
      PATH="$folder:$started_path"
    else
      for installer in $installers; do echo "| $major | $installer | - | not run: no Node $major | - | - | - | - | - |" >> "$table"; done
      skipped=1
      continue
    fi
  else
    major=$(node -p 'process.versions.node.split(".")[0]')
  fi
  export PATH
  for installer_name in $installers; do
    for with in with without; do
      one "$major" "$installer_name" "$with"
    done
  done
done

echo
echo "npm packages $version on $system"
cat "$table"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  { echo "### npm packages $version on $system"; echo; cat "$table"; } >> "$GITHUB_STEP_SUMMARY"
fi
[ "$wrong" = 0 ] || exit 1
[ "$skipped" = 0 ] || exit 3
