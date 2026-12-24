#!/bin/sh
cd "$(dirname "$0")" || exit 1
here=$(pwd)
rm -rf work && mkdir -p work/home work/tmp || exit 1
exec 3> result.txt
say() { line=$(printf '%s\n' "$1" | sed "s|$here|.|g; s|/Users/[^/ :]*|/Users/-|g; s|/home/[^/ :]*|/home/-|g" | cut -c1-300); echo "$line"; echo "$line" >&3; }
stop() { say "$1"; exit 1; }
mac= itself=on
[ "$(uname -s)" != Darwin ] || mac=1 itself=off

say "Lokma on a real Mac: $(cat commit.txt)"
if [ -n "$mac" ]; then
  virtual=$(sysctl -n kern.hv_vmm_present 2> /dev/null || echo "?")
  system=$(sw_vers -productVersion)
  say "Chip: $(sysctl -n machdep.cpu.brand_string), macOS $system, virtual: $virtual"
  [ "$(sysctl -n hw.optional.arm64 2> /dev/null)" = 1 ] || stop "This Mac has no Apple chip (M1 or newer), so it cannot answer the question. Thank you all the same."
  [ "${system%%.*}" -ge 13 ] || stop "This macOS is older than 13, so it cannot answer the question. Thank you all the same."
  xattr -dr com.apple.quarantine . 2> /dev/null
else
  virtual="?"
  say "System: $(uname -sm)"
fi
chmod +x lokma/bin/lokma
echo "This takes about a minute. Please wait for the line that begins with RIGHT or WRONG."

program=$here/lokma/bin/lokma
wrong1= wrong2= wrong3=
clean() { env -i PATH=/usr/bin:/bin:/usr/sbin:/sbin HOME="$here/work/home" TMPDIR="$here/work/tmp" LANG=en_US.UTF-8 NO_COLOR=1 perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }
bad() {
  eval "wrong$1=1"
  say "  WRONG  $2"
}
try() {
  part=$1 what=$2 wanted=$3 seconds=$4
  shift 4
  code=0
  { got=$(clean "$seconds" "$@" 2>&1) || code=$?; } 2> /dev/null
  case $code:$got in
    0:*"$wanted"*) say "  ok     $what" ;;
    *)
      bad "$part" "$what: ended with $code"
      printf '%s\n' "$got" | head -6 > work/said
      while IFS= read -r one; do say "         $one"; done < work/said
      ;;
  esac
}

say "1. Lokma"
[ -z "$mac" ] || try 1 "macOS finds the signature whole" "" 60 codesign --verify --strict "$program"
try 1 "it starts" "" 60 "$program" --version
say "         $(clean 20 "$program" --version 2>&1 | head -1), $(clean 20 "$program" --revision 2>&1 | head -1)"
try 1 "a small program" "hello 42" 30 "$program" programs/hello.mjs
try 1 "a server on this Mac that answers itself" "served 20100" 60 "$program" programs/server.mjs
try 1 "a loop, many functions" "the end" 60 "$program" programs/alone.mjs
try 1 "four threads" "the end" 60 "$program" programs/workers.mjs
try 1 "it makes a program" "" 60 "$program" build --compile programs/server.mjs --outfile work/served
[ -z "$mac" ] || try 1 "macOS finds its signature whole" "" 60 codesign --verify --strict work/served
try 1 "that program runs" "served 20100" 60 work/served

say "2. Lokma with the JIT"
try 2 "$itself without LOKMA_JIT, as it should be here" "$itself" 20 "$program" -e "console.log(process.versions.jit)"
clean 60 "$program" build --compile programs/alone.mjs --outfile work/alone > /dev/null 2>&1
for name in alone workers; do clean 60 env LOKMA_JIT=0 "$program" programs/$name.mjs > work/$name.0 2>&1; done
for calls in 40 1; do
  try 2 "on with LOKMA_JIT=$calls" "on" 20 env LOKMA_JIT=$calls "$program" -e "console.log(process.versions.jit)"
  try 2 "the server, LOKMA_JIT=$calls" "served 20100" 60 env LOKMA_JIT=$calls "$program" programs/server.mjs
  try 2 "the server as a program, LOKMA_JIT=$calls" "served 20100" 60 env LOKMA_JIT=$calls work/served
  for name in alone workers compiled; do
    case $name in
      alone) what="a loop, many functions" same=alone least=1000 ;;
      workers) what="four threads" same=workers least=10 ;;
      compiled) what="a loop, many functions, as a program" same=alone least=1000 ;;
    esac
    code=0
    log=$here/work/$name.$calls.log
    if [ $name = compiled ]; then clean 60 env LOKMA_JIT=$calls LOKMA_JIT_LOG="$log" work/alone > work/$name.$calls 2>&1 || code=$?
    else clean 60 env LOKMA_JIT=$calls LOKMA_JIT_LOG="$log" "$program" programs/$name.mjs > work/$name.$calls 2>&1 || code=$?; fi
    count=$(grep -c . "$log" 2> /dev/null || :)
    if [ $code != 0 ]; then bad 2 "$what, LOKMA_JIT=$calls: ended with $code: $(tail -1 work/$name.$calls)"
    elif ! grep -q "the end" work/$same.0 || ! cmp -s work/$same.0 work/$name.$calls; then bad 2 "$what, LOKMA_JIT=$calls: another result than without the JIT"
    elif [ "${count:-0}" -lt $least ]; then bad 2 "$what, LOKMA_JIT=$calls: only ${count:-0} functions became machine code"
    else say "  ok     $what, LOKMA_JIT=$calls: the same as without the JIT, $count functions as machine code"; fi
  done
done 2> /dev/null

say "3. The engine alone"
sh engine/run.sh > work/engine.txt 2>&1 || wrong3=1
rm -f engine/result.txt
grep '^  ' work/engine.txt > work/said
while IFS= read -r one; do say "$one"; done < work/said
grep -q '^RIGHT' work/engine.txt || wrong3=1

say "Please send back the file result.txt from this folder. Thank you!"
if [ -z "$wrong1" ]; then last="RIGHT: Lokma runs."; else last="WRONG: Lokma does not run as it should."; fi
if [ -z "$wrong2$wrong3" ]; then last="$last RIGHT: the JIT runs."; else last="$last WRONG: the JIT does not run as it should."; fi
[ "$virtual" = 0 ] || last="$last (Not a real Mac.)"
say "$last"
[ -z "$wrong1$wrong2$wrong3" ]
