#!/usr/bin/env python3
"""Builds programs with Hono and zod, React and Drizzle, sealed with and without the cut, and compares what they answer with the stock Bun.

    run.py <folder with the programs and node_modules> <lokma> <bun> <output folder> [--limited <command>]

A server is started and asked by `ask.ts`, any other program prints its answers itself. Each result is printed at once, and
the answers that differ are kept in the output folder. Exit code 1 when one differs."""

import argparse
import os
import shlex
import signal
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

PROGRAMS = ["x/hello.ts", "x/rest.ts", "x/page.tsx", "p/middleware.ts", "p/helpers.tsx", "p/routers.ts", "p/context.ts", "p/jsx.tsx", "p/react.ts", "p/drizzle.ts"]
ENV = {**os.environ, "NO_COLOR": "1", "TIMES": "1", "NODE_ENV": "production"}

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path)
parser.add_argument("lokma", type=Path)
parser.add_argument("bun", type=Path)
parser.add_argument("out", type=Path)
parser.add_argument("--limited", default="", help="stands in front of every command")
ARGS = parser.parse_args()
FOLDER, LOKMA, BUN, OUT = (path.resolve() for path in (ARGS.folder, ARGS.lokma, ARGS.bun, ARGS.out))
LIMITED = shlex.split(ARGS.limited)


def free_port():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        return listener.getsockname()[1]


def run(command, cwd, seconds=60, env=ENV):
    try:
        done = subprocess.run([*LIMITED, *map(str, command)], cwd=cwd, env=env, capture_output=True, text=True, errors="replace", timeout=seconds)
        return done.returncode, done.stdout, done.stderr
    except subprocess.TimeoutExpired as late:
        return "no end", (late.stdout or b"").decode(errors="replace"), (late.stderr or b"").decode(errors="replace")


def ask(command, name, cwd):
    port = free_port()
    server = subprocess.Popen(
        [*LIMITED, *map(str, command)], cwd=cwd, env={**ENV, "PORT": str(port)},
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace", start_new_session=True,
    )
    code, out, err = run([BUN, "--no-install", FOLDER / "ask.ts", port, name], cwd)
    ended = server.poll()
    os.killpg(server.pid, signal.SIGTERM)
    try:
        said = server.communicate(timeout=10)[0]
    except subprocess.TimeoutExpired:
        os.killpg(server.pid, signal.SIGKILL)
        said = server.communicate()[0]
    state = "the server ended with " + str(ended) if ended is not None else "the server ran to the end"
    return code, out.replace(str(port), "PORT"), err + state + ("\n" + said if ended is not None else "")


def answers(command, file, cwd):
    name = Path(file).stem
    return ask(command, name, cwd) if file.startswith("x/") else run(command, cwd)


def main():
    wrong = 0
    OUT.mkdir(parents=True, exist_ok=True)
    for file in PROGRAMS:
        source = FOLDER / file
        stock = answers([BUN, "--no-install", source], file, source.parent)
        if stock[0] != 0 or not stock[1].strip():
            print(f"WRONG  {file}: the stock Bun ends with {stock[0]}: {stock[2][-300:]}", flush=True)
            wrong += 1
            continue
        for kind, flags in (("sealed", ["--sealed"]), ("uncut", ["--sealed", "--no-cut"])):
            with tempfile.TemporaryDirectory() as room:
                program = Path(room) / "program"
                started = time.monotonic()
                build = run([LOKMA, "build", "--compile", *flags, source.name, "--outfile", program], source.parent, 180)
                if build[0] != 0 or not program.exists():
                    print(f"WRONG  {file} {kind} does not build: {' '.join(build[2].split())[-500:]}", flush=True)
                    wrong += 1
                    continue
                took = time.monotonic() - started
                signature = ""
                if sys.platform == "darwin":
                    checked = subprocess.run(["codesign", "--verify", "--strict", program], capture_output=True, text=True)
                    signature = "" if checked.returncode == 0 else ", SIGNATURE: " + checked.stderr.strip()
                got = answers([program], file, room)
                same = got[:2] == stock[:2] and not signature
                wrong += not same
                lines = stock[1].count("\n")
                first = next((f"{a!r} instead of {b!r}" for a, b in zip(got[1].split("\n"), stock[1].split("\n")) if a != b), "")
                note = "" if same else f": code {got[0]}, {first[:500]} {' '.join(got[2].split())[-600:]}{signature}"
                print(f"{'ok   ' if same else 'WRONG'}  {file} {kind}: {program.stat().st_size:,} bytes, {lines} lines, built in {took:.1f} s{note}", flush=True)
                if not same:
                    base = OUT / f"{file.replace('/', '-')}-{kind}"
                    Path(f"{base}.txt").write_text(f"code {got[0]}\n{got[1]}\n--- error output\n{got[2]}")
                    Path(f"{base}.bun.txt").write_text(f"code {stock[0]}\n{stock[1]}\n--- error output\n{stock[2]}")
    print(f"{len(PROGRAMS)} programs with Hono, {wrong} wrong")
    return 1 if wrong else 0


sys.exit(main())
