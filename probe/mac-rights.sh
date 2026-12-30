#!/bin/bash
set -u
source=$1
work=$(mktemp -d)
cc -O1 -w -o "$work/plain" "$source" || exit 1
cd "$work" || exit 1
rights() {
  echo '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>'
  for one in "$@"; do echo "<key>com.apple.security.$one</key><true/>"; done
  echo '</dict></plist>'
}
one() {
  local name=$1 options=$2
  shift 2
  cp plain try
  rights "$@" > rights.plist
  codesign --force $options --entitlements rights.plist --identifier dev.lokma.try -s - try 2> sign.txt || cat sign.txt
  printf '%-14s %-60s ' "${options:-plain}" "$*"
  ./try
  code=$?
  [ $code = 0 ] || echo "ended with $code"
}
echo "as the linker signs it: $(./plain)"
for options in "" "--options runtime" "--options kill,hard" "--options runtime,library,kill,hard"; do
  one "$options" "$options"
  one "$options" "$options" cs.allow-jit
  one "$options" "$options" cs.allow-unsigned-executable-memory
  one "$options" "$options" cs.disable-executable-page-protection
  one "$options" "$options" cs.allow-jit cs.allow-unsigned-executable-memory
  one "$options" "$options" cs.allow-jit cs.allow-unsigned-executable-memory cs.disable-executable-page-protection cs.allow-dyld-environment-variables cs.disable-library-validation
  one "$options" "$options" app-sandbox
  one "$options" "$options" app-sandbox cs.allow-jit
  one "$options" "$options" app-sandbox cs.allow-unsigned-executable-memory
done
