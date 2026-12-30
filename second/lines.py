import os, sys
folder = sys.argv[1]
lines = said = 0
silent = []
for name in sorted(os.listdir(folder)):
    p, s = (f"{folder}/{name}/{way}.out" for way in ("plain", "sealed"))
    if not os.path.exists(s):
        continue
    plain = {l.split(" ", 1)[0]: l for l in open(p).read().splitlines() if " " in l and not l.startswith("late")}
    sealed = {l.split(" ", 1)[0]: l for l in open(s).read().splitlines() if " " in l and not l.startswith("late")}
    for k in plain.keys() | sealed.keys():
        lines += 1
        a, b = plain.get(k), sealed.get(k)
        if a != b:
            if b and "SAID" in b:
                said += 1
            else:
                silent.append(f"{name}: {a} -> {b}")
print("lines", lines, "said", said, "silent", len(silent))
print("\n".join(sorted(silent)[:80]))
