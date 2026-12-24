"""usage: split.py <folder of the units> <seconds of each unit> <parts> <part, from 0>   the units of one part, all parts equally long"""
import pathlib
import sys

tests, took, parts, part = sys.argv[1:]
seconds = dict(line.split("\t") for line in pathlib.Path(took).read_text().splitlines())
units = sorted(path.stem for path in pathlib.Path(tests).glob("*.c"))
lanes = [[0, []] for _ in range(int(parts))]
for unit in sorted(units, key=lambda name: (-int(seconds.get(name, 40)), name)):
    lane = min(lanes, key=lambda lane: lane[0])
    lane[0] += int(seconds.get(unit, 40))
    lane[1].append(unit)
print("\n".join(lanes[int(part)][1]))
