import os, resource, statistics, subprocess, sys, time

program, kept = sys.argv[1:]


def once(words, jit):
    env = {k: v for k, v in os.environ.items() if not k.startswith("LOKMA_")}
    if jit == "off":
        env["LOKMA_JIT"] = "0"
    before = time.perf_counter()
    child = subprocess.Popen([program, *words], env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    out = child.stdout.read()
    _, status, usage = os.wait4(child.pid, 0)
    assert status == 0, (words, jit, status)
    return (time.perf_counter() - before) * 1000, usage.ru_maxrss / (1048576 if sys.platform == "darwin" else 1024), out.decode().strip()


for name, words, turns in (("hello", [f"{kept}/hello.js"], 80), ("server after 15,000 requests, at rest", [f"{kept}/rest.mjs"], 9)):
    seen = {"off": [], "on": []}
    for turn in range(turns):
        for jit in ("off", "on") if turn % 2 else ("on", "off"):
            seen[jit].append(once(words, jit))
    for jit, rows in seen.items():
        times, peaks = [r[0] for r in rows], [r[1] for r in rows]
        rest = f", at rest {statistics.median(int(r[2]) for r in rows) / 1024:.1f} MiB" if name != "hello" else ""
        print(f"{name}, JIT {jit}: {statistics.median(times):.1f} ms (quarter {statistics.quantiles(times)[0]:.1f} to {statistics.quantiles(times)[2]:.1f}), most memory {statistics.median(peaks):.1f} MiB{rest}")
