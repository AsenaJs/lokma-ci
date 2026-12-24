#!/usr/bin/env bash
set -uo pipefail

lokma=$1
bun=$2
work=$(mktemp -d)
cd "$work"

cat > here.ts <<'T'
const out = process.argv[2] as "pipe" | "ignore" | "inherit";
const child = Bun.spawn(["perl", "-MPOSIX", "-e", 'exit if fork; POSIX::setsid(); exit if fork; open F, ">", "orphan"; print F $$; close F; sleep 40'], { stdout: out, stderr: out === "pipe" ? "ignore" : out, stdin: "ignore" });
await child.exited;
while (!(await Bun.file("orphan").exists()) || !(await Bun.file("orphan").text())) await Bun.sleep(20);
await Bun.sleep(300);
console.log("left");
T
cat > plain.ts <<'T'
const child = Bun.spawn(["sleep", "40"], { stdout: "ignore", stderr: "ignore", stdin: "ignore" });
await Bun.write("orphan", String(child.pid));
child.unref();
console.log("left");
T
cat > leave.pl <<'P'
use POSIX;
exit if fork;
POSIX::setsid();
exit if fork;
open F, ">", "orphan";
print F $$;
close F;
close STDOUT;
close STDERR;
sleep 40;
P
echo '{"name":"orphans","version":"1.0.0","scripts":{"leave":"perl leave.pl; sleep 1; echo left"}}' > package.json

one() {
  local name=$1 began code pid tick ended=no
  shift
  rm -f orphan
  began=$(date +%s)
  "$@" > out.txt 2>&1 < /dev/null &
  pid=$!
  for tick in $(seq 1 60); do
    kill -0 "$pid" 2> /dev/null || { ended=yes; break; }
    if [ "$tick" = 40 ]; then
      sample "$pid" 1 -file sample.txt > /dev/null 2>&1
      echo "--- where $name stands"
      grep -A 45 'Call graph' sample.txt | head -50
      lsof -p "$pid" 2> /dev/null | grep -E 'PIPE|KQUEUE' | head
    fi
    sleep 0.2
  done
  if [ $ended = no ]; then kill -9 "$pid"; fi
  wait "$pid" 2> /dev/null
  code=$?
  local alive=none
  if [ -s orphan ]; then
    if kill -0 "$(cat orphan)" 2> /dev/null; then alive=lives; else alive=gone; fi
    kill -9 "$(cat orphan)" 2> /dev/null
  fi
  echo "$name: ended by itself $ended, code $code, $(($(date +%s) - began)) s, orphan $alive, said: $(tr '\n' ' ' < out.txt | cut -c1-160)"
}

for who in bun lokma; do
  program=${!who}
  for flag in "" --no-orphans; do
    for out in pipe ignore; do one "$who ${flag:-plain} here.ts $out" "$program" $flag here.ts $out; done
    one "$who ${flag:-plain} plain.ts" "$program" $flag plain.ts
    one "$who ${flag:-plain} run leave" "$program" $flag run leave
  done
done
