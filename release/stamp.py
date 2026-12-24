import os
import subprocess
import sys

root = sys.argv[1]
listed = subprocess.run(["git", "-C", root, "ls-files", "-s", "-z"], check=True, capture_output=True, text=True).stdout
count = 0
for entry in listed.split("\0"):
    if not entry:
        continue
    meta, path = entry.split("\t", 1)
    mode, blob, _ = meta.split(" ")
    full = os.path.join(root, path)
    if mode == "160000" or not os.path.lexists(full):
        continue
    moment = (1_000_000_000 + int(blob[:12], 16) % 400_000_000) * 1_000_000_000
    os.utime(full, ns=(moment, moment), follow_symlinks=False)
    count += 1
print(f"stamped {count} files")
