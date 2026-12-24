"""usage: total.py <folder with the parts> <number of parts> <folder for the result>   joins the results of the parts

The result is result.tsv (file, cases that passed), failures.tsv, times.tsv (file, seconds) and missing.list (files of
a part that got no result). The summary goes to the standard output.
"""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent


def lines(path):
    return [line for line in path.read_text().splitlines() if line] if path.exists() else []


def main(folder, parts, out):
    folder, out = pathlib.Path(folder), pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    cases = {line.split("\t")[0]: int(line.split("\t")[3]) for line in lines(HERE / "inventory" / "test-cases.tsv")[1:]}
    passed, done, failures, times, missing, gone = {}, [], [], [], [], []
    for part in range(int(parts)):
        where = folder / f"part-{part}"
        wanted = lines(where / "part.list")
        if not wanted:
            gone.append(part)
            continue
        ran = set(lines(where / "part.tsv.done"))
        done += sorted(ran)
        missing += [name for name in wanted if name not in ran]
        passed.update((line.split("\t")[0], int(line.split("\t")[1])) for line in lines(where / "part.tsv")[1:])
        failures += lines(where / "failures.tsv")
        times += lines(where / "part.tsv.times")
    for name, content in (("result.tsv", ["file\tcases"] + [f"{file}\t{passed.get(file, 0)}" for file in sorted(done)]),
                          ("failures.tsv", sorted(failures)), ("times.tsv", sorted(times)), ("missing.list", sorted(missing))):
        (out / name).write_text("\n".join(content) + "\n")
    listed = sum(max(cases.get(file, 0), passed.get(file, 0)) for file in done)
    slowest = sorted(times, key=lambda line: -int(line.split("\t")[1]))[:10]
    print(f"{sum(passed.values())} of {listed} cases pass in {len(done)} files")
    print(f"{len(missing)} files have no result, parts without any: {gone or 'none'}")
    print("slowest files, seconds:")
    for line in slowest:
        print(f"  {line}")


main(*sys.argv[1:])
