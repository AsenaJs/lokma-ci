#!/bin/bash
set -euo pipefail

if [ "$SYSTEM" = linux-arm64 ]; then
  /work/tools/packages-arm64.sh
  bun_name=bun-linux-aarch64
  bun_sha256=$BUN_SHA256_ARM64
else
  echo "Server = https://archive.archlinux.org/repos/$SNAPSHOT/\$repo/os/\$arch" > /etc/pacman.d/mirrorlist
  pacman --disable-sandbox --noconfirm --noprogressbar -Syyuu --needed \
  clang llvm lld cmake ninja meson nodejs npm node-gyp python python-setuptools git openssh openssl sqlite curl wget jq \
  ripgrep fd unzip zip zstd brotli lsof gdb rust zig perl procps-ng psmisc iproute2 openbsd-netcat socat which \
  util-linux inetutils > /var/log/pacman-run.log 2>&1 || { tail -40 /var/log/pacman-run.log; exit 1; }
  bun_name=bun-linux-x64
  bun_sha256=$BUN_SHA256
fi

printf '#!/bin/sh\necho "Cannot connect to the Docker daemon" >&2\nexit 1\n' > /usr/bin/docker
chmod 755 /usr/bin/docker

echo 'tester:x:1000:1000::/home/tester:/bin/bash' >> /etc/passwd
echo 'tester:x:1000:' >> /etc/group

curl -sSfL --retry 3 -o /var/tmp/bun.zip "https://github.com/oven-sh/bun/releases/download/bun-v$BUN_VERSION/$bun_name.zip"
echo "$bun_sha256  /var/tmp/bun.zip" | sha256sum -c
mkdir -p /opt/bun
unzip -q -j /var/tmp/bun.zip "$bun_name/bun" -d /opt/bun
chmod 755 /opt/bun/bun
rm /var/tmp/bun.zip

echo "Bun's tests may run here" > /etc/lokma-test-machine
cat > /start.sh <<'START'
#!/bin/bash
set -eu
ulimit -c 0
exec setpriv --reuid=1000 --regid=1000 --clear-groups --inh-caps=-all env -i $(env | grep '^BUN_TEST_SERVICE_\|^LOKMA_JIT=\|^LOKMA_JIT2=\|^LOKMA_INLINE=\|^LOKMA_REHEARSE=' || true) \
  HOME=/home/tester USER=tester PATH=/opt/bun:/usr/bin LANG=C.UTF-8 TERM=xterm-256color TMPDIR=/tmp WIDTH="$(nproc)" "$@"
START
chmod 755 /start.sh

headers=$(grep -m1 'NODE_HEADERS_VERSION = ' /work/bun/test/napi/node-napi-tests/harness.ts | grep -oE '[0-9]+\.[0-9]+\.[0-9]+')
curl -sSfL --retry 3 -o /var/tmp/SHASUMS256.txt "https://nodejs.org/dist/v$headers/SHASUMS256.txt"
curl -sSfL --retry 3 -o "/var/tmp/node-v$headers-headers.tar.gz" "https://nodejs.org/dist/v$headers/node-v$headers-headers.tar.gz"
(cd /var/tmp && grep " node-v$headers-headers.tar.gz\$" SHASUMS256.txt | sha256sum -c)
mkdir -p "/home/tester/.cache/node-gyp/$headers"
tar -xzf "/var/tmp/node-v$headers-headers.tar.gz" -C "/home/tester/.cache/node-gyp/$headers" --strip-components=1
echo 11 > "/home/tester/.cache/node-gyp/$headers/installVersion"
chown -R 1000:1000 /home/tester/.cache
rm "/var/tmp/node-v$headers-headers.tar.gz" /var/tmp/SHASUMS256.txt

mkdir -p /var/tmp/install
chown -R 1000:1000 /var/tmp/install /work/bun /work/out

uname -r
nproc
node --version
python --version
clang --version | head -1
/opt/bun/bun --revision
