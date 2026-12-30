"""measure.py <program> <starts> <folder for logs>: the four programs with LOKMA_JIT2=0 and 1 in turns, each start a process of its own. Called by whole.sh."""
import hashlib, os, re, resource, statistics, subprocess, sys, time

program, starts, logs = sys.argv[1], int(sys.argv[2]), sys.argv[3]
"""How each has to end, and what it has to say, how often at least: one that fails in the same way every time measures nothing. tsc ends with 2, the project has no types of Bun here."""
PROGRAMS = {
    "React on the server": (["react.jsx", "1500"], 0, rb"^\d{8,}\n$", 1),
    "validation with zod": (["validation.mjs", "600"], 0, rb"invalid_type", 1),
    "a server with Drizzle": (["drizzle.mjs", "30000"], 0, rb"requests 30000 sum \d+", 1),
    "tsc, cold, scripts/build": (["node_modules/typescript/lib/tsc.js", "-p", "."], 2, rb"error TS\d+", 100),
}
wrap = os.environ.get("WRAP", "").split()


def once(arguments, second, log=None):
    env = {**os.environ, "NODE_ENV": "production", "LOKMA_JIT2": str(second)}
    if log:
        env["LOKMA_JIT2_LOG"], env["LOKMA_JIT_LOG"] = log, log + ".first"
    before, began = resource.getrusage(resource.RUSAGE_CHILDREN), time.monotonic()
    ended = subprocess.run([*wrap, program, *arguments], env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=300)
    wall, after = time.monotonic() - began, resource.getrusage(resource.RUSAGE_CHILDREN)
    said = ended.stdout + ended.stderr
    answer = f"{ended.returncode} {hashlib.sha256(said).hexdigest()[:12]} {len(said)}"
    return wall, after.ru_utime + after.ru_stime - before.ru_utime - before.ru_stime, answer, said


wrong = False
print("| program | first JIT, s | second compiler, s | wall time | processor time | code |\n|---|---:|---:|---:|---:|---:|", flush=True)
for number, (name, (arguments, code_wanted, words, times)) in enumerate(PROGRAMS.items()):
    log = f"{logs}/{number}.log"
    _, _, expected, said = once(arguments, 0)
    if not expected.startswith(f"{code_wanted} ") or len(re.findall(words, said)) < times:
        print(f"{name} has not run: {expected} {said[:300]!r}")
        wrong = True
        continue
    _, _, logged, _ = once(arguments, 1, log)
    code = [int(row[5]) for row in (line.split("\t") for line in open(log)) if row[0] in ("code", "round")] if os.path.exists(log) else []
    full = [line.strip() for path in (log, log + ".first") if os.path.exists(path) for line in open(path, errors="replace") if "no room" in line]
    if full:
        print(f"{name}: the memory for code was full: {full[:2]}")
    if not code:
        print(f"{name}: nothing was compiled, both columns are the same program")
        wrong = True
    pairs = []
    answers = {expected, logged}
    for turn in range(starts):
        pair = {}
        for second in (0, 1) if turn % 2 else (1, 0):
            pair[second] = once(arguments, second)
            answers.add(pair[second][2])
        pairs.append(pair)
    if len(answers) != 1:
        print(f"{name}: different answers {sorted(answers)}")
        wrong = True

    def change(of):
        parts = [100 * (pair[1][of] / pair[0][of] - 1) for pair in pairs]
        error = statistics.stdev(parts) / len(parts) ** 0.5 if len(parts) > 1 else 0
        return f"{statistics.mean(parts):+.1f} ± {error:.1f} %"

    middle = [statistics.median(pair[second][0] for pair in pairs) for second in (0, 1)]
    print(f"| {name} | {middle[0]:.2f} | {middle[1]:.2f} | {change(0)} | {change(1)} | {len(code)} pieces, {sum(code) / 1024:.0f} KB |", flush=True)
    print(f"answer {expected}", file=sys.stderr)
print(f"mean of the pairs and its standard error, {starts} starts in turns")
sys.exit(wrong)
