#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1
sw_vers
chmod +x toy*
./toy one two > whole.txt
wanted=$?
echo "the whole toy: code $wanted"
cat whole.txt
wrong=0
for file in toy.*; do
  codesign --verify --strict "$file" && echo "ok    signature of $file" || { echo "WRONG signature of $file"; wrong=1; }
  "./$file" one two > got.txt 2> said.txt
  code=$?
  if [ "$code" = "$wanted" ] && cmp -s whole.txt got.txt; then
    echo "ok    $file"
  else
    echo "WRONG $file: code $code"
    wrong=1
    cat got.txt said.txt
    otool -l "$file" | head -150
    dyld_info -segments -fixups -exports -validate_only "$file" 2>&1 | head -60
    dyld_info -fixups -exports "$file" 2>&1 | head -60
  fi
done
exit "$wrong"
