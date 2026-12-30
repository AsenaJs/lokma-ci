file=test/js/bun/util/filesystem_router.test.ts
clean() { env -i HOME="$HOME/tester/home" USER="$USER" PATH="$root/bin:$node:$python:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin" LANG=en_US.UTF-8 TMPDIR="${temporary:-/tmp}" NO_COLOR=1 BUN_ENABLE_CRASH_REPORTING=0 "$@"; }
ls -ld /tmp; ls -la /private/tmp | head -40
mkdir -p "$root/plain"
for base in /tmp /private/tmp "$root/plain"; do
  cat > "$root/small.ts" <<P
import fs from "node:fs";
const folder = fs.mkdtempSync("$base/lokma-cut-");
fs.writeFileSync(folder + "/index.tsx", "");
console.error("made");
const router = new Bun.FileSystemRouter({ dir: folder, style: "nextjs" });
console.error("read");
router.reload();
console.log(router.match("/?a=1").name, router.match("/?a=1").query);
fs.rmSync(folder, { recursive: true });
P
  for way in off delivered stock; do
    who=bun-lokma more=()
    [ $way != off ] || more=(LOKMA_JIT=0 LOKMA_REHEARSE=0)
    [ $way != stock ] || who=bun
    clean ${more[@]+"${more[@]}"} "$root/bin/$who" "$root/small.ts" > "$kept/small.txt" 2>&1 &
    child=$!
    for tick in $(seq 20); do kill -0 $child 2> /dev/null || break; sleep 0.5; done
    if kill -0 $child 2> /dev/null; then
      echo "== small program in $base, $way: STILL RUNS after 10 s, said: $(tr '\n' ' ' < "$kept/small.txt")"
      sample $child 2 -mayDie 2> /dev/null | sed -n '/Call graph/,/Total number/p' | head -60 | cut -c1-200
      lsof -p $child 2> /dev/null | tail -15 | cut -c1-200
      kill -9 $child
    else
      echo "== small program in $base, $way: ended, said: $(tr '\n' ' ' < "$kept/small.txt")"
    fi
    wait $child 2> /dev/null
  done
done
for temporary in /tmp "$root/plain"; do
  for who in bun-lokma bun; do
    began=$SECONDS code=0
    (cd "$root/bun" && clean "$root/bin/timeout" 150 "$root/bin/$who" test "./$file") > "$kept/router.$who.txt" 2>&1 || code=$?
    echo "== $file, $who, temporary folder $temporary: ended with $code after $((SECONDS - began)) s"
    grep -a '^(fail)\|^ *[0-9]* \(pass\|fail\|skip\)$\|^Ran ' "$kept/router.$who.txt" | cut -c1-240
    [ $code != 124 ] || tail -25 "$kept/router.$who.txt" | cut -c1-240
  done
done
