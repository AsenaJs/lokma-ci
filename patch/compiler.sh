#!/usr/bin/env bash
set -euo pipefail
case $(uname -s) in
  Linux)
    wget -qO- https://apt.llvm.org/llvm-snapshot.gpg.key | sudo tee /etc/apt/trusted.gpg.d/apt.llvm.org.asc > /dev/null
    echo "deb http://apt.llvm.org/noble/ llvm-toolchain-noble-23 main" | sudo tee /etc/apt/sources.list.d/llvm.list > /dev/null
    sudo apt-get update -qq -o Dir::Etc::sourcelist=sources.list.d/llvm.list -o Dir::Etc::sourceparts=- -o APT::Get::List-Cleanup=0
    sudo apt-get install -y -qq clang-23 lld-23 llvm-23 libclang-rt-23-dev > /dev/null
    echo /usr/lib/llvm-23/bin >> "$GITHUB_PATH"
    ;;
  Darwin)
    brew install --quiet llvm > /dev/null
    echo "$(brew --prefix llvm)/bin" >> "$GITHUB_PATH"
    mkdir -p "$RUNNER_TEMP/bin"
    printf '%s\n' '#!/bin/sh' 'exec perl -e "alarm shift; exec @ARGV or exit 127" "$@"' > "$RUNNER_TEMP/bin/timeout"
    chmod +x "$RUNNER_TEMP/bin/timeout"
    echo "$RUNNER_TEMP/bin" >> "$GITHUB_PATH"
    ;;
esac
npm install --global --no-fund --no-audit bun@1.5.0 > /dev/null
