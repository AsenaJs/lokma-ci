#!/usr/bin/env bash
set -uo pipefail
[ $# = 4 ] || { echo 'usage: patch/row.sh <source of lokma> <quickjs-ng with test262> <parts> <how many random programs of each kind>
  Parts of second.sh on one machine: small,checked,units-0-2|units-1-2,engine. A comma means one after the other, | side by side. It ends at the small programs if they are wrong. In a row the units leave out the mode shares' >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd)
case $3 in *,*) export ONE_MODE=1 ;; *) exec bash "$here/second.sh" "$@" ;; esac
logs=$(mktemp -d)
wrong=0
IFS=, read -r -a row <<< "$3"
for step in "${row[@]}"; do
  IFS='|' read -r -a beside <<< "$step"
  began=$SECONDS
  running=()
  for i in "${!beside[@]}"; do
    [ "$i" = 0 ] || sleep 20
    XDG_CACHE_HOME=$logs/cache.$i bash "$here/second.sh" "$1" "$2" "${beside[$i]}" "$4" > "$logs/$i" 2>&1 &
    running+=($!)
  done
  for i in "${!beside[@]}"; do
    wait "${running[$i]}" && said=right || { said=WRONG; wrong=1; }
    cat "$logs/$i"
    echo "@@ ${beside[$i]}: $said after $((SECONDS - began)) seconds"
    [ "${beside[$i]}" != small ] || [ $said = right ] || exit 1
  done
done
echo "@@ row: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
