set -euo pipefail

folder=$1
version=$2
mode=$3
registry=https://registry.npmjs.org/
systems=(linux-x64 linux-arm64 darwin-arm64)
prefix=$(cat "$(dirname "$0")/../package-prefix")
stem=$(tr / - <<< "${prefix#@}")
main=$(cat "$(dirname "$0")/../package-name")
main_stem=$(tr / - <<< "${main#@}")
flags=()
case $mode in
  publish) ;;
  rehearsal) flags=(--dry-run) ;;
  *) echo "mode is publish or rehearsal"; exit 1 ;;
esac

published() {
  local out errors
  errors=$(mktemp)
  if out=$(npm view "$1@$version" dist.integrity --registry "$registry" --prefer-online 2> "$errors"); then
    printf '%s' "$out"
  elif ! grep -q E404 "$errors"; then
    cat "$errors" >&2
    return 1
  fi
}

put() {
  local name=$1 file=$2 there own
  own=sha512-$(openssl dgst -sha512 -binary "$file" | base64 -w0)
  there=$(published "$name")
  if [ -n "$there" ]; then
    if [ "$there" = "$own" ]; then
      echo "$name@$version is out already with the same sum, skipped"
      return
    fi
    echo "$name@$version is out already with another sum: $there, ours is $own"
    exit 1
  fi
  npm publish "$file" --access public --ignore-scripts --registry "$registry" ${flags[@]+"${flags[@]}"}
}

for system in "${systems[@]}"; do
  put "$prefix$system" "$folder/$stem$system-$version.tgz"
done

if [ "$mode" = publish ]; then
  for system in "${systems[@]}"; do
    for try in $(seq 60); do
      [ -z "$(published "$prefix$system")" ] || break
      [ "$try" != 60 ] || { echo "$prefix$system@$version cannot be seen at the registry, lokma is not published. Run this again later."; exit 1; }
      sleep 10
    done
    echo "$prefix$system@$version is at the registry"
  done
fi

put "$main" "$folder/$main_stem-$version.tgz"
