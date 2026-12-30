clean() { env -i HOME="$HOME/tester/home" USER="$USER" PATH="/usr/bin:/bin:/usr/sbin:/sbin" LANG=en_US.UTF-8 TMPDIR=/tmp NO_COLOR=1 BUN_ENABLE_CRASH_REPORTING=0 "$@"; }
gh run download 51965629669 --repo "$GITHUB_REPOSITORY" --name package-macos-arm64 --dir "$root/old" && tar -xzf "$root/old"/*darwin*.tgz -C "$root/old"
git -C "$root/bun" show HEAD:src/lokma/cut/programs/B/b31.ts > "$root/b31.ts" 2> /dev/null || cp "$root/bun/src/lokma/cut/programs/B/b31.ts" "$root/b31.ts"
clean "$program" build --compile "$root/b31.ts" --outfile "$root/whole" > /dev/null
clean "$program" build --compile --sealed "$root/b31.ts" --outfile "$root/sealed" > /dev/null
sampled=0
for turn in $(seq 10); do
  for way in stock lokma lokma-off whole sealed old; do
    more=()
    case $way in
      stock) run=("$stock" "$root/b31.ts") ;;
      lokma) run=("$program" "$root/b31.ts") ;;
      lokma-off) run=("$program" "$root/b31.ts") more=(LOKMA_JIT=0 LOKMA_REHEARSE=0) ;;
      whole) run=("$root/whole") ;;
      sealed) run=("$root/sealed") ;;
      old) run=("$root/old/package/bin/lokma" "$root/b31.ts") ;;
    esac
    clean ${more[@]+"${more[@]}"} "${run[@]}" > "$kept/$way.$turn" 2>&1 &
    child=$!
    for tick in $(seq 16); do kill -0 $child 2> /dev/null || break; sleep 0.25; done
    if kill -0 $child 2> /dev/null; then
      echo "$way: still runs after 4 s"
      [ $sampled -ge 6 ] || sample $child 1 -mayDie > "$kept/$way.$turn.sample" 2> /dev/null
      sampled=$((sampled + 1))
      kill -9 $child
    else
      echo "$way: ended, $(tr '\n' ' ' < "$kept/$way.$turn" | cut -c1-160)"
    fi
    wait $child 2> /dev/null
  done
done | sort | uniq -c
for one in "$kept"/*.sample; do [ ! -f "$one" ] || { echo "== $one"; sed -n '/Call graph/,/Total number/p' "$one" | head -45 | cut -c1-200; }; done
