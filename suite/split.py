"""usage: split.py plan <parts> [files]            the numbers of the parts as JSON, for the matrix
       split.py list <parts> <part> [files]     the test files of one part, one in each line

The parts are meant to take the same time. A file weighs the seconds it took in an earlier run (inventory/times.tsv,
file and seconds), and without that an estimate from its driver, its folder and its number of cases. [files] names test
files or beginnings of their paths, separated by spaces or commas; without it every file of inventory/test-cases.tsv is
taken.
"""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
SLOW = (("test/bundler/", 4), ("test/bake/", 4), ("test/cli/install/", 4), ("test/napi/", 4), ("test/integration/", 3),
        ("test/cli/hot/", 3), ("test/cli/watch/", 3), ("test/js/third_party/", 2), ("test/js/node/http2/", 2))


def chosen(wanted):
    lines = (HERE / "inventory" / "test-cases.tsv").read_text().splitlines()
    names = lines[0].split("\t")
    rows = [dict(zip(names, line.split("\t"))) for line in lines[1:]]
    asked = [word for word in re.split(r"[\s,]+", wanted) if word]
    if not asked:
        return rows
    found = [row for row in rows if any(row["file"].startswith(word) for word in asked)]
    known = {row["file"] for row in rows}
    extra = [word for word in asked if re.search(r"\.test\.[jt]sx?$", word) and word not in known]
    return found + [{"file": word, "driver": "bun:test", "cases": "0"} for word in extra]


def weights(rows):
    path = HERE / "inventory" / "times.tsv"
    seen = dict(line.split("\t") for line in path.read_text().splitlines() if "\t" in line) if path.exists() else {}
    found = {}
    for row in rows:
        name = row["file"]
        if name in seen:
            found[name] = max(1.0, float(seen[name]))
        elif row["driver"] == "script":
            found[name] = 1.0
        else:
            factor = next((factor for start, factor in SLOW if name.startswith(start)), 1)
            found[name] = min(300.0, (3 + int(row["cases"]) * 0.05) * factor)
    return found


def split(rows, parts):
    weight = weights(rows)
    bins = [[0.0, []] for _ in range(parts)]
    for name in sorted(weight, key=lambda name: (-weight[name], name)):
        lightest = min(range(parts), key=lambda index: (bins[index][0], index))
        bins[lightest][0] += weight[name]
        bins[lightest][1].append(name)
    return bins


def main(mode, parts, rest):
    part = int(rest.pop(0)) if mode == "list" else None
    rows = chosen(rest[0] if rest else "")
    if not rows:
        sys.exit("no test file fits what was asked for")
    parts = max(1, min(int(parts), len(rows), 256))
    if mode == "plan":
        print(json.dumps(list(range(parts))))
    else:
        print("\n".join(sorted(split(rows, parts)[part][1])))


main(sys.argv[1], sys.argv[2], sys.argv[3:])
