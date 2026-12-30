#!/usr/bin/env python3
"""Builds the programs of `programs`, sealed with and without the cut, and compares what they print with the stock Bun.

    run.py <lokma> <output folder> [--set <folder>] [--bun <the stock bun of this system>] [--limited <command>]

`--set` names another folder with `programs` and `expected`, such as `../systems`: what differs between systems, the resolver
of names, watching files, child processes, sockets. A program `<name>.macos.ts` is only tried on macOS.

`expected` holds what the stock Bun prints on Linux, which has the same data of languages as Lokma on every system. The stock
Bun of macOS takes them from the system, so what it prints differently is shown and is no fault. Exit code 1 when a program
of Lokma differs from `expected`."""

import argparse
import os
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("lokma", type=Path)
parser.add_argument("out", type=Path)
parser.add_argument("--bun", type=Path)
parser.add_argument("--set", type=Path, default=HERE)
parser.add_argument("--limited", default="", help="stands in front of every command")
ARGS = parser.parse_args()
LOKMA, OUT, LIMITED = ARGS.lokma.resolve(), ARGS.out.resolve(), shlex.split(ARGS.limited)
ENV = {**os.environ, "TZ": "UTC", "NO_COLOR": "1"}


def run(command, cwd, seconds=60):
    try:
        done = subprocess.run([*LIMITED, *map(str, command)], cwd=cwd, env=ENV, capture_output=True, text=True, errors="replace", timeout=seconds)
        return done.returncode, done.stdout, done.stderr
    except subprocess.TimeoutExpired as late:
        return "no end", (late.stdout or b"").decode(errors="replace"), (late.stderr or b"").decode(errors="replace")


def first_difference(got, wanted):
    pairs = zip([*got.split("\n"), "<end>"], [*wanted.split("\n"), "<end>"])
    return next((f"{a[:300]!r} instead of {b[:300]!r}" for a, b in pairs if a != b), "")


def main():
    wrong = programs = 0
    OUT.mkdir(parents=True, exist_ok=True)
    for source in sorted((ARGS.set / "programs").glob("*.ts")):
        if source.stem.endswith(".macos") and sys.platform != "darwin":
            continue
        source = source.resolve()
        programs += 1
        wanted = (ARGS.set / "expected" / f"{source.stem}.txt").read_text()
        for kind, flags in (("sealed", ["--sealed"]), ("uncut", ["--sealed", "--no-cut"])):
            with tempfile.TemporaryDirectory() as room:
                program = Path(room) / "program"
                build = run([LOKMA, "build", "--compile", *flags, source, "--outfile", program], room, 180)
                if build[0] != 0 or not program.exists():
                    print(f"WRONG  {source.stem} {kind} does not build: {' '.join(build[2].split())[-500:]}", flush=True)
                    wrong += 1
                    continue
                signature = ""
                if sys.platform == "darwin":
                    checked = subprocess.run(["codesign", "--verify", "--strict", program], capture_output=True, text=True)
                    signature = "" if checked.returncode == 0 else ", SIGNATURE: " + checked.stderr.strip()
                code, out, err = run([program], room)
                is_right = code == 0 and out == wanted and not signature
                wrong += not is_right
                note = "" if is_right else f": code {code}, {first_difference(out, wanted)} {' '.join(err.split())[-500:]}{signature}"
                print(f"{'ok   ' if is_right else 'WRONG'}  {source.stem} {kind}: {program.stat().st_size:,} bytes{note}", flush=True)
                if not is_right:
                    (OUT / f"{source.stem}-{kind}.txt").write_text(f"code {code}\n{out}\n--- error output\n{err}")
        if ARGS.bun:
            code, out, err = run([ARGS.bun.resolve(), "--no-install", source], source.parent)
            if out != wanted:
                lines = sum(a != b for a, b in zip(out.split("\n"), wanted.split("\n")))
                print(f"note   {source.stem}: the stock Bun of this system prints {lines} lines differently, code {code}: {first_difference(out, wanted)}", flush=True)
                (OUT / f"{source.stem}-bun-of-this-system.txt").write_text(out)
    print(f"{programs} programs of {ARGS.set.resolve().name}, {wrong} wrong")
    return 1 if wrong or programs == 0 else 0


sys.exit(main())
