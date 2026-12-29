#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

. /etc/os-release
rm -f /etc/apt/sources.list /etc/apt/sources.list.d/*
cat > /etc/apt/sources.list.d/snapshot.sources <<SOURCES
Types: deb
URIs: https://snapshot.ubuntu.com/ubuntu/$UBUNTU_SNAPSHOT/
Suites: $VERSION_CODENAME $VERSION_CODENAME-updates $VERSION_CODENAME-security
Components: main universe
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
SOURCES

apt() { apt-get -y -q -o Acquire::Retries=5 --no-install-recommends "$@" >> /var/log/apt-run.log 2>&1 || { tail -40 /var/log/apt-run.log; exit 1; }; }

apt -o Acquire::https::Verify-Peer=false update
apt -o Acquire::https::Verify-Peer=false install ca-certificates
apt update
apt dist-upgrade
apt install build-essential clang llvm lld cmake ninja-build meson \
  python3 python3-dev python3-venv python3-setuptools python-is-python3 git openssh-client openssh-server openssl sqlite3 \
  curl wget jq ripgrep fd-find unzip zip zstd brotli xz-utils bzip2 lsof gdb rustc cargo perl procps psmisc iproute2 \
  iputils-ping netcat-openbsd socat debianutils util-linux hostname file gawk
ln -s /usr/bin/fdfind /usr/bin/fd

curl -sSfL --retry 3 -o /var/tmp/node.tar.xz "https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-linux-arm64.tar.xz"
echo "$NODE_SHA256  /var/tmp/node.tar.xz" | sha256sum -c
tar -xJf /var/tmp/node.tar.xz -C /usr --strip-components=1 --no-same-owner --exclude='*/CHANGELOG.md' --exclude='*/LICENSE' --exclude='*/README.md'
ln -s ../lib/node_modules/npm/node_modules/node-gyp/bin/node-gyp.js /usr/bin/node-gyp
rm /var/tmp/node.tar.xz

if getent passwd 1000 > /dev/null; then
  userdel --remove "$(getent passwd 1000 | cut -d: -f1)"
fi
