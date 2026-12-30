"""usage: attacks.py <program> <stock bun> <every-attack.py> <folder for outputs> <part>/<parts>

Runs every attack script with the JIT off, as delivered and with each function translated at its first call. What the three say has to be the same. Times and sizes are left out. Where something differs all of them run twice more, so that a script that never says the same twice is told from one that says something else with the JIT.
"""
import concurrent.futures, difflib, os, pathlib, re, signal, subprocess, sys

program, stock, rows_of, folder, share = sys.argv[1:]
part, parts = map(int, share.split("/"))
root = pathlib.Path(__file__).resolve().parent / "tree"
folder = pathlib.Path(folder)
folder.mkdir(parents=True, exist_ok=True)
source = open(rows_of).read()
rows = [row.split() for line in re.search(r'ROWS = """\n(.*?)"""', source, re.S).group(1).splitlines() for row in line.split("|")]
named = {words[0] for words in rows}
for path in sorted((root / "spikes/speed").glob("attack-*.*js")):
    name = path.name[7:]
    name = name[:-3] if name.endswith(".js") else name
    if name not in named and name not in source.split("LEFT_OUT = {")[1].split("}\nSETTINGS")[0]:
        rows.append([name])
BROKEN = re.compile(r"Assertion|panicked|panic:|JIT: a function|Segmentation|SIGSEGV|SIGABRT|SIGILL|SIGTRAP|SIGBUS|Bus error|unreachable code|has crashed")
SETTINGS = {"off": {"LOKMA_JIT": "0", "LOKMA_REHEARSE": "0"}, "delivered": {"LOKMA_NIX": "1", "LOKMA_NUL": "1"}, "first": {"LOKMA_JIT2": "0", "LOKMA_REHEARSE": "0"}, "each": {"LOKMA_JIT": "1", "LOKMA_JIT2": "0"}}


def run(which, words, setting):
    file = f"spikes/speed/attack-{words[0]}" + ("" if "." in words[0] else ".js")
    env = {k: v for k, v in os.environ.items() if not k.startswith("LOKMA_")}
    env.update(BUN_DEBUG_QUIET_LOGS="1", BUN_ENABLE_CRASH_REPORTING="0", NO_COLOR="1", LIMIT_MEMORY="1500M", LIMIT_SECONDS="230")
    env.update(SETTINGS[setting])
    child = subprocess.Popen(["tools/limited", "run", which, file, *words[1:]], cwd=root, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)
    try:
        out, err = child.communicate(timeout=240)
        code = child.returncode
    except subprocess.TimeoutExpired:
        os.killpg(child.pid, signal.SIGKILL)
        out, err = child.communicate()
        code = "time"
    text = out.decode(errors="replace")
    text = re.sub(r"(?<=private MB ).*|\d+(?= bytes each)", "<n>", text)
    text = re.sub(r"\b\d[\d.,]*\s?(ms|ns|µs|us|s|MB|KB|MiB|KiB)\b", "<n>", text).replace(which, "<program>")
    err = err.decode(errors="replace")
    broken = next((line.strip()[:200] for line in err.splitlines() if BROKEN.search(line)), "")
    if isinstance(code, int) and code < 0:
        broken = f"signal {-code} {broken}"
    return code, text.splitlines(), broken, err


def lines(a, b):
    return [line[:200] for line in difflib.unified_diff(a[1], b[1], lineterm="", n=0) if line[:1] in "+-" and line[:3] not in ("+++", "---")] + ([f"exit {a[0]} -> {b[0]}"] if a[0] != b[0] else [])


def attack(words):
    name = " ".join(words)
    base = run(program, words, "off")
    says = {s: run(program, words, s) for s in ("delivered", "first", "each")}
    breaks = [f"{s}: {r[2]}" for s, r in {"off": base, **says}.items() if r[2]]
    different = {s: lines(base, r) for s, r in says.items() if lines(base, r)}
    if not different and not breaks:
        return name, "same", len(base[1]), base[0], ""
    bun = run(stock, words, "off")
    more = [run(program, words, "off") for _ in range(2)]
    varies = any(lines(base, m) for m in more)
    note = []
    for s, first in different.items():
        again = [run(program, words, s) for _ in range(2)]
        stays = all(lines(base, r) for r in again)
        note += [f"{s}: {'every time' if stays else 'not every time'}, {len(first)} lines", *first[:8]]
    path = folder / (re.sub(r"\W", "_", name) + ".txt")
    path.write_text("".join(f"##### {s} exit {r[0]}\n" + "\n".join(r[1])[:200000] + "\n--- errors\n" + r[3][:4000] + "\n" for s, r in {"bun": bun, "off": base, **says}.items()))
    verdict = "BROKEN" if breaks else "varies without the JIT" if varies else "OTHER"
    return name, verdict, len(base[1]), base[0], "\n      ".join(breaks + note + [f"stock bun: exit {bun[0]}, {len(lines(bun, base))} lines other than off"])


mine = [words for i, words in enumerate(rows) if i % parts == part]
counts = {}
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    for name, verdict, count, code, note in pool.map(attack, mine):
        counts[verdict] = counts.get(verdict, 0) + 1
        print(f"{verdict:6} {name}: {count} lines, exit {code}" + (f"\n      {note}" if note else ""), flush=True)
print(f"@@ attacks {share}: {counts}")
sys.exit(1 if counts.get("BROKEN") or counts.get("OTHER") else 0)
