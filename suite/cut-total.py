"""usage: cut-total.py <folder with the parts> <number of parts> <folder for the result>   joins the tables of the cut

The result is cut.tsv (one line for each script), kinds.tsv (the parts that were missing, with the number of scripts and
up to five of them) and details/. The summary goes to the standard output.
"""
import collections
import pathlib
import shutil
import sys

COUNTED = ("lost", "differs", "output", "apart", "no build", "lost-both")


def main(folder, parts, out):
    folder, out = pathlib.Path(folder), pathlib.Path(out)
    (out / "details").mkdir(parents=True, exist_ok=True)
    head, rows, gone = None, [], []
    repeated = []
    for part in range(int(parts)):
        where = folder / f"part-{part}"
        if (where / "again.tsv").exists():
            lines = (where / "again.tsv").read_text().splitlines()
            repeated += lines[1:] if repeated else lines
            for detail in sorted((where / "details").glob("*.txt")):
                shutil.copyfile(detail, out / "details" / detail.name)
            continue
        table = where / "cut.tsv"
        if not table.exists():
            gone.append(part)
            continue
        lines = table.read_text().splitlines()
        head = lines[0]
        rows += [line.split("\t") for line in lines[1:]]
        for detail in sorted((where / "details").glob("*.txt")):
            shutil.copyfile(detail, out / "details" / detail.name)
    if repeated:
        (out / "again.tsv").write_text("\n".join(repeated) + "\n")
        print(f"{len(repeated) - 1} runs, parts without a table: {gone or 'none'}")
        print("\n".join("\t".join(line.split("\t")[:7]) for line in repeated))
        return
    rows.sort(key=lambda row: (row[1] not in COUNTED, row[1], row[2], row[0]))
    (out / "cut.tsv").write_text("\n".join([head or "script"] + ["\t".join(row) for row in rows]) + "\n")
    kinds = collections.defaultdict(list)
    for row in rows:
        if row[1] in COUNTED:
            kinds[(row[2], row[1])].append(row[0])
    ordered = sorted(kinds.items(), key=lambda item: (-len(item[1]), item[0]))
    (out / "kinds.tsv").write_text("".join(f"{part}\t{verdict}\t{len(names)}\t{' '.join(names[:5])}\n" for (part, verdict), names in ordered))
    count = collections.Counter(row[1] for row in rows)
    print(f"{len(rows)} scripts, parts without a table: {gone or 'none'}")
    print(", ".join(f"{verdict}: {number}" for verdict, number in count.most_common()))
    print(f"{sum(count[verdict] for verdict in COUNTED)} differ, {len(ordered)} kinds; in {count['lost-both']} of them the whole program fails too")
    sizes = [(int(row[6]), int(row[7])) for row in rows if len(row) > 7 and row[6] and row[7]]
    if sizes:
        middle = len(sizes) // 2
        print(f"middle size: cut {sorted(a for a, _ in sizes)[middle]}, whole {sorted(b for _, b in sizes)[middle]}")
    for (part, verdict), names in ordered:
        print(f"{len(names):5}  {verdict:8}  {part}  e.g. {names[0]}")
    unseen = collections.defaultdict(list)
    for row in rows:
        for error in row[8].split(" || ") if len(row) > 8 and row[8] else []:
            unseen[error].append(row[0])
    (out / "unseen.tsv").write_text("".join(f"{len(names)}\t{error}\t{' '.join(names[:5])}\n" for error, names in sorted(unseen.items(), key=lambda item: -len(item[1]))))
    print(f"{len(unseen)} errors about a missing part that nobody saw")
    for error, names in sorted(unseen.items(), key=lambda item: -len(item[1])):
        print(f"{len(names):5}  unseen  {error[:300]}  e.g. {names[0]}")


main(*sys.argv[1:])
