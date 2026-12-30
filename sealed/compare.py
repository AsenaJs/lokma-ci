"""Builds each program of `src/lokma/cut/programs` with `--sealed` and with `--sealed --no-cut`, and compares the two.

    python3 compare.py <programs folder> <lokma binary> <output folder> [--programs <names>] [--plant <name>]

The programs and the way they are built and started come from `run.py` (the cases, their drivers and what they expect) and
`strangers.py` of that folder. The program built with `--no-cut` takes the place of the stock Bun. `LOKMA` names a folder
whose `tools/limited` is used, and `SEALED_BUILDS` a file that it notes each build in.

A program is `same` when both end alike with the same standard output and error output, `on purpose` when they differ in the
way that its table says, `known fault` when its table names a fault of today, `not here` when the case needs what this system does not have, and
`different` otherwise. A signature that does not verify makes it `different` too. Exit code 1
when one is `different`."""

import argparse
import concurrent.futures
import dataclasses
import json
import os
import re
import shlex
import shutil
import sys
import threading
from pathlib import Path


def arguments():
    parser = argparse.ArgumentParser(description="Compares sealed programs with and without the cut.")
    parser.add_argument("programs_folder", type=Path)
    parser.add_argument("lokma", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--programs", default="all", help="all, or beginnings of names separated by spaces")
    parser.add_argument("--plant", default="", help="a name whose expected output is made wrong, to see the run fail")
    return parser.parse_args()


ARGS = arguments()
sys.path.insert(0, str(ARGS.programs_folder.resolve()))

import run as cases_set
import strangers

PLANTED = "planted: this line is expected and no program prints it\n"


def builds_noted():
    log = Path(os.environ["SEALED_BUILDS"])
    return [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []


def chosen(name):
    return ARGS.programs == "all" or any(name.startswith(begin) for begin in ARGS.programs.split())


def shown(answer):
    if answer is None:
        return "not built\n"
    code, out, err = answer
    return f"exit code {code}\n--- standard output\n{out}\n--- error output\n{err}\n"


PRINTING = threading.Lock()
DONE = []


def rank(text):
    """Programs that use what differs most between systems come first, so that a job which is cut short has said the most."""
    for place, pattern in enumerate(FIRST):
        if re.search(pattern, text):
            return place
    return len(FIRST)


FIRST = (
    r"dliub|Bun as any|\bbuild\b|reactCompiler|[Pp]reload|new Worker",
    r"Bun\.serve|createServer|Bun\.listen|\bhono\b",
    r"ReadableStream|WritableStream|TransformStream|node:stream|pipeline\(",
    r"node:crypto|crypto\.subtle|CryptoHasher|Bun\.password",
    r"zlib|gzip|zstd|CompressionStream|brotli",
    r"node:fs|Bun\.file|Bun\.write|fs/promises",
    r"\bWorker\b|worker_threads|MessageChannel",
    r"setTimeout|setInterval|setImmediate|node:timers",
    r"node:tls|https|\btls\b|fetch\(",
    r"[\"']node:|child_process|Bun\.spawn|Bun\.\$",
    r"\bclass\b",
    r"RegExp|\.match\(|\.replace\(|matchAll",
    r"\bIntl\b|toLocale|\bzod\b",
)


def result(name, verdict, note, sizes, answers=()):
    with PRINTING:
        DONE.append(verdict)
        first = " ".join(note.split())[:700]
        print(f"{len(DONE):4} {verdict:11} {name}" + (f": {first}" if verdict == "different" else ""), flush=True)
    if verdict == "different":
        folder = ARGS.out / "different" / name
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "why.txt").write_text(note + "\n")
        for file, text in answers:
            (folder / file).write_text(text)
    return {"name": name, "verdict": verdict, "note": note, "cut": sizes.get("cut"), "whole": sizes.get("whole")}


def sizes_and_signatures(outfiles):
    sizes, bad = {}, []
    for built in builds_noted():
        if built["outfile"] in outfiles:
            kind = outfiles[built["outfile"]] or ("whole" if built["whole"] else "cut")
            sizes[kind] = built["size"]
            if built["signature"]:
                bad.append(f"signature of the {kind} program: {built['signature']}")
    return sizes, bad


class Both(cases_set.Runner):
    """Runs a case twice in the same folder, one after the other: as it is, and with `--no-cut` added."""

    def answers(self, case, folder):
        build, cut = self.build_and_run(case, folder)
        first = len(builds_noted())
        words = [word for word in shlex.split(case.flags) if word not in ("--only-named-modules", "--no-cut")]
        whole_case = dataclasses.replace(case, flags=shlex.join([*words, "--no-cut"]))
        whole_build, whole = self.build_and_run(whole_case, folder)
        return build, cut, whole_build, whole

    def compare(self, case, number):
        name = f"{case.part}/{case.name}"
        folder = self.root / f"case-{number}"
        (folder / "tmp").mkdir(parents=True)
        try:
            build, cut, whole_build, whole = self.removing_its_folders(case, folder)
            sizes, bad = sizes_and_signatures({str(folder / "program"): ""})
            answers = [
                ("cut.txt", shown(cut and (cut.code, cut.out.decode(errors="replace"), cut.err))),
                ("whole.txt", shown(whole and (whole.code, whole.out.decode(errors="replace"), whole.err))),
            ]
            if ARGS.plant == name and whole is not None:
                whole = dataclasses.replace(whole, out=whole.out + PLANTED.encode())
                answers[1] = ("whole.txt", shown((whole.code, whole.out.decode(errors="replace"), whole.err)))
            if sys.platform == "darwin" and whole is not None and "bwrap: not found" in whole.err:
                verdict, note = "not here", "needs bubblewrap, which only Linux has"
            elif whole is None:
                verdict, note = "different", f"the --no-cut build fails: {cases_set.first_error(whole_build.err, whole_build.out)}"
            elif cut is not None and not cut.no_end and self.alike(cut, whole):
                verdict, note = "same", ""
            else:
                outcome = cases_set.judge(case, build, cut, whole)
                error_differs = outcome.came == "same"
                if error_differs:
                    verdict = "different" if case.expected.startswith("same") else "on purpose"
                elif outcome.result == "wrong":
                    verdict = "different"
                else:
                    verdict = "known fault" if outcome.result == "still red" else "on purpose"
                note = f"came {'another error output' if error_differs else outcome.came}, expected {case.expected}: {outcome.error}"
            if bad:
                verdict, note = "different", "; ".join(bad)
            return result(name, verdict, note, sizes, answers)
        except Exception as failure:
            return result(name, "different", f"the runner failed: {failure!r}", {})
        finally:
            shutil.rmtree(folder, ignore_errors=True)

    def alike(self, cut, whole):
        def lines(answer):
            return [line for line in strangers.plain((answer.code, "", answer.err))[2] if line]

        return cut.code == whole.code and cut.out == whole.out and lines(cut) == lines(whole)


def compare_cases():
    parts = sorted(p.name for p in cases_set.SET.iterdir() if p.is_dir() and (p / "cases.tsv").exists())
    cases = [c for c in cases_set.read_cases(parts) if chosen(f"{c.part}/{c.name}")]
    if not cases:
        return []
    root = cases_set.OUT / f"run-{os.getpid()}"
    shutil.rmtree(root, ignore_errors=True)
    (root / "parts").mkdir(parents=True)
    for part in parts:
        shutil.copytree(cases_set.SET / part, root / "parts" / part)
    runner = Both(ARGS.lokma.resolve(), shutil.which("bun"), None, False, [], root)

    def text_of(case):
        path = root / "parts" / case.part / case.program
        return path.read_text(errors="replace") if path.exists() else ""

    return [(rank(text_of(case)), runner.compare, (case, number)) for number, case in enumerate(cases)]


ANSWERS = threading.local()
STARTED = strangers.limited


def noted(command, cwd, seconds, env=None, given=""):
    answer = STARTED(command, cwd, seconds, env, given)
    words = [str(word) for word in command]
    if "build" in words and "--outfile" in words:
        ANSWERS.outfiles[words[words.index("--outfile") + 1]] = "whole" if "--no-cut" in words else "cut"
        ANSWERS.build_errors.append(answer[2])
    else:
        kind = "cut" if Path(words[0]).parent.name == "cut" else "whole"
        if kind == "whole" and ANSWERS.plant:
            answer = (answer[0], answer[1] + PLANTED, answer[2])
        ANSWERS.runs.setdefault(kind, []).append(f"=== run {shlex.join(words[1:])}\n{shown(answer)}")
    return answer


def compare_stranger(name, runs, files, known):
    ANSWERS.outfiles, ANSWERS.runs, ANSWERS.build_errors = {}, {}, []
    ANSWERS.plant = ARGS.plant == name
    try:
        _, wrong, seen, _ = strangers.compare(name, runs, files, known, ARGS.lokma.resolve(), ["--sealed"], False)
        sizes, bad = sizes_and_signatures(ANSWERS.outfiles)
        note = "\n".join([*wrong, *bad])
        verdict = "different" if note else "on purpose" if seen else "same"
        answers = [(f"{kind}.txt", "".join(texts)) for kind, texts in ANSWERS.runs.items()]
        answers.append(("build.txt", "\n".join(ANSWERS.build_errors)))
        return result(name, verdict, note, sizes, answers)
    except Exception as failure:
        return result(name, "different", f"the runner failed: {failure!r}", {})


def compare_strangers():
    strangers.limited = noted
    programs, files = strangers.read_programs()
    known = strangers.read_known("known.tsv")
    picked = {name: runs for name, runs in programs.items() if chosen(name)}
    return [
        (rank(files[strangers.file_of(name)]), compare_stranger, (name, runs, files, known))
        for name, runs in picked.items()
    ]


def table(results):
    def number(value):
        return "-" if value is None else f"{value:,}"

    def row(one):
        share = f"{one['cut'] / one['whole']:.0%}" if one["cut"] and one["whole"] else "-"
        return f"| {one['name']} | {one['verdict']} | {number(one['cut'])} | {number(one['whole'])} | {share} |"

    head = "| Program | Result | `--sealed` | `--sealed --no-cut` | Share |\n|---|---|---|---|---|"
    return "\n".join([head, *map(row, results)])


def main():
    ARGS.out.mkdir(parents=True, exist_ok=True)
    tasks = sorted(compare_cases() + compare_strangers(), key=lambda task: task[0])
    with concurrent.futures.ThreadPoolExecutor(os.cpu_count()) as pool:
        results = [task.result() for task in [pool.submit(work, *given) for _, work, given in tasks]]
    order = {"different": 0, "known fault": 1, "not here": 2, "on purpose": 3, "same": 4}
    results.sort(key=lambda one: (order[one["verdict"]], one["name"]))
    counts = {verdict: sum(one["verdict"] == verdict for one in results) for verdict in order}
    total = f"{len(results)} programs: " + ", ".join(f"{count} {verdict}" for verdict, count in counts.items())
    if not results:
        total = f"no program has a name that begins with {ARGS.programs!r}"
    (ARGS.out / "summary.md").write_text(f"{total}\n\n{table(results)}\n")
    for one in results:
        if one["verdict"] == "different":
            print(f"different: {one['name']}: {one['note']}"[:2000])
    print(total)
    return 1 if counts["different"] or not results else 0


if __name__ == "__main__":
    sys.exit(main())
