#!/usr/bin/env bash
set -uo pipefail
lokma=${1:?the path of lokma} bun=${2:?the path of the stock bun} program=${3:?the program}
work=$(mktemp -d)
cp "$program" "$work/b31.ts"
sed 's#"/tmp/#"/private/tmp/#' "$program" > "$work/private.ts"
cd "$work" || exit 1
diff b31.ts private.ts
one() {
  "$@" > out.txt 2> err.txt &
  local child=$! waited=0
  while kill -0 "$child" 2> /dev/null; do
    if [ "$waited" -ge 20 ]; then
      if [ ! -f "sampled-$label" ]; then
        touch "sampled-$label"
        sample "$child" 2 -file "sample-$label.txt" > /dev/null 2>&1
        echo "== where $label stands"
        sed -n '/^Call graph/,/^Total number/p' "sample-$label.txt" | head -70
        ls -la /private/tmp | head -12
      fi
      kill -9 "$child"
      wait "$child" 2> /dev/null
      echo "$label: no end in 20 s, printed: $(tr '\n' ' ' < out.txt) $(head -c 300 err.txt | tr '\n' ' ')" >> all.txt
      return
    fi
    sleep 1
    waited=$((waited + 1))
  done
  wait "$child"
  echo "$label: code $?, printed: $(tr '\n' ' ' < out.txt) $(head -c 300 err.txt | tr '\n' ' ')" >> all.txt
}
for name in b31 private; do
  "$lokma" build --compile --sealed "$name.ts" --outfile "$name-cut" > /dev/null 2>&1
  "$lokma" build --compile --sealed --no-cut "$name.ts" --outfile "$name-whole" > /dev/null 2>&1
  for time in $(seq 10); do
    label="$name-stock-bun"; one "$bun" --no-install "$name.ts"
    label="$name-lokma"; one "$lokma" "$name.ts"
    label="$name-lokma-without-jit"; [ "$time" -gt 2 ] || LOKMA_JIT=0 one "$lokma" "$name.ts"
    label="$name-whole"; one "./$name-whole"
    label="$name-cut"; one "./$name-cut"
    ! grep -q "$name.*no end" all.txt || [ "$time" -lt 3 ] || break
  done
done
sort all.txt | uniq -c
