#!/usr/bin/env bash
set -u

lokma=$1
man tcpdump 2> /dev/null | col -b | grep -n -A 22 -E '^ +-k' | head -40
sudo -n tcpdump --version 2>&1 | head -4
asked() {
  "$lokma" -e 'await require("node:dns/promises").lookup("control.lokma-exam.example").catch(() => {})'
  "$lokma" -e 'const s = require("node:net").connect(8080, "192.0.2.7"); s.on("error", () => {}); setTimeout(() => s.destroy(), 1000)'
  "$lokma" -e 'await fetch("http://fetch.lokma-exam.example/").catch(() => {})'
  curl -s -m 2 http://curl.lokma-exam.example/
}
question() {
  echo "=== tcpdump $*"
  sudo -n tcpdump "$@" > out.txt 2> err.txt &
  sleep 3
  asked
  sleep 2
  sudo -n pkill -INT tcpdump
  sleep 1
  head -5 err.txt
  echo "$(wc -l < out.txt) lines, of them:"
  grep -E 'lokma|192\.0\.2\.7|curl' out.txt | head -14 | cut -c1-260
}
question -i pktap,all -k NPE -n -l 'tcp[tcpflags] & tcp-syn != 0 or udp or ip6'
question -i pktap,all -k NPE -n -l
question -i pktap,all -n -l -k
question -i pktap -n -l -k
question -i any -n -l
