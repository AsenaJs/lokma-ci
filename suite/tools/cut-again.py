"""usage: cut-again.py <program> <list> <folder for the results> <times>   runs the cut and the whole program often

For scripts where one run of each says too little. Each script of <list> is built cut and whole as cut-run.py does it,
and both run <times> times, in turn. again.tsv has a line for each run: exit code, seconds, number of printed lines,
whether the output is that of the first run of the same form once folders, times and ports are made equal, the first line
that names an error, and the last line. details/ holds the whole output of every run.
"""
import concurrent.futures
import importlib.util
import os
import pathlib
import re
import shutil
import sys
import threading
import time

spec = importlib.util.spec_from_file_location("cut_run", pathlib.Path(__file__).with_name("cut-run.py"))
cut_run = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cut_run)


def again(program, name, serial, times):
    path = cut_run.CHECKOUT / name
    room = pathlib.Path(f"/tmp/cut/{serial}")
    rows, detail = [], []
    try:
        flags = cut_run.flags_of(path)
        made = {form: cut_run.build(program, path, room, form, flags)[0] for form in ("whole", "cut")}
        first = {}
        for number in range(1, times + 1):
            for form in ("whole", "cut"):
                if not made[form]:
                    rows.append([name, form, number, "no build", "", "", "", "", ""])
                    continue
                variables = cut_run.environment(room, serial, NODE_SKIP_FLAG_CHECK="1")
                started = time.monotonic()
                code, printed, errors = cut_run.run([str(made[form])], path.parent, variables)
                seconds = time.monotonic() - started
                lines = (printed + errors).splitlines()
                evened = (code, cut_run.even(printed, room), cut_run.even(errors, room))
                like = "first" if form not in first else ("same" if evened == first[form] else "other")
                first.setdefault(form, evened)
                error = next((line.strip() for line in lines if re.search(r"ENOENT|Error\b|error:", line)), "")
                rows.append([name, form, number, code, f"{seconds:.2f}", len(lines), like, error[:200], (lines[-1].strip() if lines else "")[:200]])
                detail.append(f"===== {form} {number}: exit {code}, {seconds:.2f} s\n--- stdout\n{printed}\n--- stderr\n{errors}\n")
    except Exception as failure:
        rows.append([name, "", "", f"the runner failed: {failure}"[:200], "", "", "", "", ""])
    finally:
        shutil.rmtree(room, ignore_errors=True)
    return rows, "".join(detail)


def main(program, listed, out, times):
    out = pathlib.Path(out)
    (out / "details").mkdir(parents=True, exist_ok=True)
    names = [line for line in pathlib.Path(listed).read_text().splitlines() if line]
    pathlib.Path("/tmp/cut").mkdir(exist_ok=True)
    columns = ["script", "form", "run", "exit", "seconds", "lines", "like the first", "first error", "last line"]
    table = (out / "again.tsv").open("w")
    table.write("\t".join(columns) + "\n")
    lock = threading.Lock()

    def one(item):
        serial, name = item
        rows, detail = again(program, name, serial, int(times))
        with lock:
            for row in rows:
                table.write("\t".join(" ".join(str(cell).split()) for cell in row) + "\n")
                print("\t".join(str(cell) for cell in row[:7]), flush=True)
            table.flush()
            (out / "details" / (name.replace("/", "_") + ".txt")).write_text(detail)

    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(one, enumerate(names, 1)))
    table.close()


main(*sys.argv[1:])
