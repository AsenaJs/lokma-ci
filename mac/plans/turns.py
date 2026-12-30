"""usage: turns.py <program> <folder of the programs> <turns>. Each program with rehearsed calls off, as delivered, all without the clock (2) and a made-up clock (7), by turns, with the interpreter alone and with the compilers. All answers have to be the same."""
import json, os, statistics, subprocess, sys, time

program, folder, turns = sys.argv[1], sys.argv[2], int(sys.argv[3])
SETTINGS = {"0": "0", "unset": None, "2": "2", "7": "7"}
PROGRAMS = {"mixed.js": ["20000"], "mixed.js, one query": ["20000"], "kysely.js": ["8000"], "typebox.js": ["20000"], "probe.js": []}
wrong = False
for jit in ("0", None):
    for name, words in PROGRAMS.items():
        times, answers, own = {s: [] for s in SETTINGS}, set(), {s: {"same": [], "never": []} for s in SETTINGS}
        for turn in range(turns):
            order = list(SETTINGS)[turn % 4:] + list(SETTINGS)[:turn % 4]
            for setting in order:
                env = {k: v for k, v in os.environ.items() if not k.startswith("LOKMA_")}
                env.update({"HASH": "1"}, **({"ONLY": "1"} if "one query" in name else {}))
                if SETTINGS[setting] is not None:
                    env["LOKMA_REHEARSE"] = SETTINGS[setting]
                if jit is not None:
                    env["LOKMA_JIT"] = jit
                began = time.perf_counter()
                done = subprocess.run([program, f"{folder}/{name.split(',')[0]}", *words], env=env, capture_output=True, text=True, timeout=300)
                times[setting].append(time.perf_counter() - began)
                if done.returncode:
                    wrong = True
                    print(f"WRONG {name} {setting}: ended with {done.returncode} {done.stderr[:300]}")
                    continue
                if name == "probe.js":
                    said = json.loads(done.stdout.strip().splitlines()[-1])
                    answers.add(said["said"])
                    for kind in ("same", "never"):
                        own[setting][kind].append(said[kind])
                else:
                    answers.add(done.stdout)
        if len(answers) != 1:
            wrong = True
            print(f"WRONG {name}: {len(answers)} different answers")
        base = statistics.median(times["0"])
        row = "  ".join(f"{s}: {statistics.median(times[s]):.3f} s ({100 * (statistics.median(times[s]) / base - 1):+.1f} %)" for s in SETTINGS)
        print(f"@@ {name}, {'interpreter alone' if jit else 'with the compilers'}: {row}", flush=True)
        if name == "probe.js":
            for kind in ("same", "never"):
                zero = statistics.median(own["0"][kind])
                print(f"@@   {kind}: " + "  ".join(f"{s}: {statistics.median(own[s][kind]):.3f} us ({100 * (statistics.median(own[s][kind]) / zero - 1):+.1f} %)" for s in SETTINGS), flush=True)
sys.exit(wrong)
