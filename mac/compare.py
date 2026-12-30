"""usage: compare.py <folder> <a> <b>     files whose number of passing cases differs
       compare.py <folder> --table   what the files that differ said in each run, WORSE where the best with the JIT is below the worst without it, or the JIT fails more often"""
import glob, os, sys

folder = sys.argv[1]


def read(name):
    return {l.split("\t")[0]: int(l.split("\t")[1]) for l in open(f"{folder}/{name}.tsv").read().splitlines()[1:]}


def why(name, file):
    return next((l.split("\t", 3)[3][:500] for l in open(f"{folder}/{name}.failures") if l.startswith(file + "\t")), "")


if sys.argv[2] != "--table":
    a, b = read(sys.argv[2]), read(sys.argv[3])
    print("\n".join(sorted(f for f in a.keys() | b.keys() if a.get(f, 0) != b.get(f, 0))), end="\n" if a != b else "")
else:
    files = open(f"{folder}/differ.list").read().split()
    runs = lambda jit: [jit] + sorted(os.path.basename(p)[:-4] for p in glob.glob(f"{folder}/{jit}.[0-9].tsv"))
    print(f"without the JIT {sum(read('off').values())} cases pass, with it {sum(read('on').values())}")
    for file in files:
        off, on = ([read(r).get(file, 0) for r in runs(jit)] for jit in ("off", "on"))
        most = max(off + on)
        bad = lambda all: sum(n < most for n in all[1:])
        word = "WORSE " if bad(on) > bad(off) else "better" if bad(off) > bad(on) else "varies"
        print(f"{word} {file}: without {off}, with {on}")
        if word == "WORSE ":
            print("       " + next((why(r, file) for r in runs("on") if why(r, file)), "").replace("\n", " "))
