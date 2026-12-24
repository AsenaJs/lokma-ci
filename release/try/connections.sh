#!/usr/bin/env bash
set -uo pipefail

lokma=$1
bun=$2
here=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
work=$(mktemp -d)
xcrun clang -arch arm64 -arch arm64e -O1 -Wall -dynamiclib -o "$work/watch.dylib" "$here/exam/watch-mac.c" || exit 1
cd "$work"
ask() {
  local name=$1
  shift
  rm -f log
  echo "== $name"
  WATCH_LOG="$work/log" DYLD_INSERT_LIBRARIES="$work/watch.dylib" "$@" > said.txt 2>&1 < /dev/null
  echo "code $?, $(tr '\n' ' ' < said.txt | cut -c1-140)"
  sort log 2> /dev/null | uniq -c | sort -rn | head -12
}
fetching='await fetch("http://fetch.lokma-exam.example/").catch(() => {}); console.log("done")'
for program in "$lokma" "$bun"; do
  echo "#### $program"
  ask "nothing" "$program" -e 'console.log(1)'
  ask "lookup" "$program" -e 'await require("node:dns/promises").lookup("control.lokma-exam.example").catch(() => {})'
  ask "resolve" "$program" -e 'await require("node:dns/promises").resolve4("resolve.lokma-exam.example").catch(() => {})'
  ask "address" "$program" -e 'const s = require("node:net").connect(8080, "192.0.2.7"); s.on("error", () => {}); setTimeout(() => s.destroy(), 500)'
  ask "datagram" "$program" -e 'const s = require("node:dgram").createSocket("udp4"); s.send("x", 9, "192.0.2.8", () => s.close())'
  ask "fetch" "$program" -e "$fetching"
  ask "fetch of a child" "$program" -e "Bun.spawnSync([process.execPath, '-e', $(printf '%s' "$fetching" | python3 -c 'import json,sys; print(json.dumps(sys.stdin.read()))')])"
  ask "curl of a child" "$program" -e 'Bun.spawnSync(["/usr/bin/curl", "-s", "-m", "2", "http://curl.lokma-exam.example/"])'
done
echo "#### scripts of package.json"
which -a bash sh zsh
echo '{"name":"asks","scripts":{"say":"\"$ASKER\" ask.ts"}}' > package.json
echo "$fetching" > ask.ts
export ASKER=$lokma
ask "a script through Apple's shell" "$lokma" run say
other=$(brew --prefix)/bin
ls -l "$other/bash" "$other/zsh" 2>&1
mkdir -p shells
for shell in bash sh; do ln -sf "$other/bash" shells/$shell; done
ask "a script through another shell" env "PATH=$work/shells:$PATH" "$lokma" run say
ask "a script through another shell, env not Apple's" "$lokma" -e "Bun.spawnSync([process.execPath, 'run', 'say'], { env: { ...process.env, PATH: '$work/shells:' + process.env.PATH } })"
echo "#### tcpdump"
sudo -n tcpdump -i pktap,all -n -l -k 'tcp[tcpflags] & tcp-syn != 0 or udp or ip6' > raw.txt 2> raw-errors.txt &
sleep 3
/usr/bin/curl -s -m 5 https://example.com/ > /dev/null
"$lokma" -e "$fetching"
"$lokma" -e 'const s = require("node:net").connect(8080, "192.0.2.7"); s.on("error", () => {}); setTimeout(() => s.destroy(), 500)'
"$lokma" -e 'await fetch("https://example.org/").catch(() => {})'
sleep 2
sudo -n pkill -INT tcpdump
sleep 1
cat raw-errors.txt
grep -E 'proc (lokma|curl|bun)|example' raw.txt | cut -c1-260 | head -20
