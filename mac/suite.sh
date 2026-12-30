#!/bin/bash
set -uo pipefail
share=$1 shares=$2 program=$3 stock=$4 kept=$5
here=$(cd "$(dirname "$0")" && pwd)
root=$PWD/work files=${FILES:-test/js/ test/cli/run}
out=$root/out-$share
mkdir -p "$root/tools" "$out" "$root/bin" "$kept"
cp -R "$here/../suite/tools/." "$root/tools/"
mkdir -p "$root/inventory" && cp -R "$here/../suite/inventory/." "$root/inventory/"
cp "$program" "$root/bin/bun-lokma"
cp "$stock" "$root/bin/bun"
cat > "$root/bin/timeout" <<'P'
#!/usr/bin/perl
use POSIX ":sys_wait_h";
my $hard = 5;
if ($ARGV[0] eq "-k") { shift; $hard = shift }
my $seconds = shift;
my $child = fork;
if (!$child) { exec @ARGV or exit 127 }
$SIG{TERM} = $SIG{INT} = sub { kill "TERM", $child };
my $late = 0;
$SIG{ALRM} = sub { if ($late++) { kill "KILL", $child } else { kill "TERM", $child; alarm $hard } };
alarm $seconds;
1 while waitpid($child, 0) < 0 && $!{EINTR};
exit 124 if $late;
exit($? & 127 ? 128 + ($? & 127) : $? >> 8);
P
printf '#!/bin/sh\necho "Cannot connect to the Docker daemon" >&2\nexit 1\n' > "$root/bin/docker"
chmod 755 "$root/bin"/*
echo "Bun's tests may run here" | sudo tee /etc/lokma-test-machine > /dev/null
git init -q "$root/bun"
git -C "$root/bun" remote add origin https://github.com/AsenaJs/lokma.git 2> /dev/null
git -C "$root/bun" fetch -q --depth 1 origin "$COMMIT" && git -C "$root/bun" checkout -q FETCH_HEAD || exit 1
mkdir -p "$HOME/tester/install" "$HOME/tester/home"
(cd "$root/bun" && for folder in . test; do (cd $folder && env -i HOME="$HOME/tester/install" PATH="$root/bin:/usr/bin:/bin:/usr/sbin:/sbin" "$stock" install --frozen-lockfile 2>&1 | tail -3); done)
python3 "$here/../suite/split.py" list "$shares" "$share" "$files" | grep -v '^test/js/sql/\|^test/js/valkey/' > "$out/part.list"
if [ -n "${SLICE:-}" ]; then
  awk -v one="${SLICE%-*}" -v all="${SLICE#*-}" 'NR % all == one' "$out/part.list" > "$out/slice.list" && mv "$out/slice.list" "$out/part.list"
fi
wc -l < "$out/part.list"
node=$(dirname "$(command -v node)") python=$(dirname "$(command -v python3)")
one() {
  local jit=$1 name=$2 list=$3 width=$4 more=()
  [ "$jit" = on ] || more=(LOKMA_JIT=0 LOKMA_REHEARSE=0)
  env -i ${more[@]+"${more[@]}"} HOME="$HOME/tester/home" USER="$USER" PATH="$root/bin:$node:$python:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin" LANG=en_US.UTF-8 TERM=xterm-256color TMPDIR=/tmp BUN_ENABLE_CRASH_REPORTING=0 \
    "$stock" "$root/tools/run-tests.ts" "$root/bin/bun-lokma" --width "$width" --only "$list" --out "$out/$name.tsv" --failures "$out/$name.failures" > "$out/$name.log" 2>&1
  echo "$name: $(grep 'cases pass' "$out/$name.log" || tail -3 "$out/$name.log")"
}
if [ -n "${EXTRA:-}" ]; then
  . "$here/$EXTRA"
  exit 0
fi
if [ -n "${TURNS:-}" ]; then
  IFS='|' read -r file name <<< "$AGAIN"
  for turn in $(seq "$TURNS"); do
    for way in off delivered stock; do
      who=bun-lokma more=()
      [ $way != off ] || more=(LOKMA_JIT=0 LOKMA_REHEARSE=0)
      [ $way != stock ] || who=bun
      code=0
      (cd "$root/bun" && env -i ${more[@]+"${more[@]}"} HOME="$HOME/tester/home" USER="$USER" PATH="$root/bin:$node:$python:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin" LANG=en_US.UTF-8 TMPDIR=/tmp NO_COLOR=1 BUN_ENABLE_CRASH_REPORTING=0 \
        "$root/bin/timeout" 60 "$root/bin/$who" test "./$file" -t "$name" > "$kept/turn.$turn.$way" 2>&1) || code=$?
      echo "$way ended with $code, $(grep -c '^(pass)' "$kept/turn.$turn.$way") right, $(grep -c '^(fail)' "$kept/turn.$turn.$way") wrong"
    done
  done | tee "$kept/turns.txt" | sort | uniq -c
  exit 0
fi
if [ -n "${LOOK:-}" ]; then
  while IFS='|' read -r file name; do
    for who in bun-lokma bun; do
      echo "== $who, $file, $name"
      (cd "$root/bun" && env -i HOME="$HOME/tester/home" USER="$USER" PATH="$root/bin:$node:$python:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin" LANG=en_US.UTF-8 TMPDIR=/tmp NO_COLOR=1 BUN_ENABLE_CRASH_REPORTING=0 \
        "$root/bin/timeout" 90 "$root/bin/$who" test "./$file" -t "$name" 2>&1 | grep -v '^(skip)\|^(todo)\|^$' | cut -c1-400 | tail -70)
    done
  done <<< "$LOOK"
  exit 0
fi
echo "the tests see the JIT $(env -i "$root/bin/bun-lokma" -p process.versions.jit), with LOKMA_JIT=0 $(env -i LOKMA_JIT=0 "$root/bin/bun-lokma" -p process.versions.jit)"
began=$SECONDS
one on on "$out/part.list" 3
echo "delivered took $((SECONDS - began)) s"
began=$SECONDS
one off off "$out/part.list" 3
echo "without the JIT took $((SECONDS - began)) s"
python3 "$here/compare.py" "$out" off on > "$out/differ.list"
echo "$(wc -l < "$out/differ.list") files differ, they run again alone, four times each"
if [ -s "$out/differ.list" ]; then
  for turn in 1 2 3 4; do
    one off "off.$turn" "$out/differ.list" 1
    one on "on.$turn" "$out/differ.list" 1
  done
fi
python3 "$here/compare.py" "$out" --table | tee "$kept/table.txt"
cp "$out"/*.tsv "$out"/*.failures "$out"/*.list "$out"/*.log "$kept/" 2> /dev/null
! grep -q '^WORSE' "$kept/table.txt"
