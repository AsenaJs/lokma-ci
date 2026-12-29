"""usage: cut-run.py <program> <list> <folder for the results>   does every script of the list keep its parts when cut?

Each script of <list> (paths below /work/bun) that passes as a plain run of <program> is built twice into a program of
its own with `build --compile --sealed`: cut to what it can reach (LOKMA_CUT=tell) and whole (--no-cut). Both run in the
folder of the script, with the same environment and time limit. The flags of the script's "// Flags:" line are built
into both.

A verdict for each script, in cut.tsv:

  lost          the cut program ends with 134 or says that something was left out or removed, the whole one does not
  differs       the whole program passes and the cut one does not
  lost-both     the cut program says that something was left out, and the whole one fails too, in another way
  output       both pass, and what they print differs, twice in a row
  no build      only the cut program cannot be built
  same          no difference
  compiled      the whole program fails too, in the same way, or cannot be built: the script does not work in any compiled form
  apart         both fail, or only the whole one does, and the code or what they print differs, twice in a row
  plain         the script does not pass as a plain run, it is not built
  unsteady      a difference that a second try does not show

The column `unseen` has the errors about a missing part that the cut program made and printed nowhere, each with the
functions that ran, the innermost first: somebody caught it and said nothing. It is filled for every verdict.

details/ holds what was built and printed for every script that is lost, differs, output, apart or no build.
"""
import concurrent.futures
import os
import pathlib
import re
import shutil
import signal
import subprocess
import sys
import threading

CHECKOUT = pathlib.Path("/work/bun")
CONFIG = "/work/tools/bunfig.node.toml"
SECONDS = 30
PROCESSES = 600
COUNTED = ("lost", "differs", "output", "apart", "no build", "lost-both")
SAYS_GONE = re.compile(r"left out of this executable|was left out|were left out of|was removed|ERR_FEATURE_REMOVED")
ALONE = shutil.which("unshare")


def alone(command):
    """Runs the command in a namespace of processes of its own, so that nothing of it stays behind. It is not the first
    process there: that one would ignore signals. It may have PROCESSES processes and threads: a script that starts itself
    without end stops there, and the others beside it still find room."""
    if not ALONE:
        return command
    return [ALONE, "--user", "--map-current-user", "--pid", "--fork", "--kill-child=SIGKILL", "sh", "-c", f'ulimit -u {PROCESSES}; "$0" "$@"; exit $?', *command]


def run(command, folder, environment, seconds=SECONDS):
    child = subprocess.Popen(alone(command), cwd=folder, env=environment, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, start_new_session=True)
    try:
        out, err = child.communicate(timeout=seconds)
        code = child.returncode if child.returncode >= 0 else 128 - child.returncode
    except subprocess.TimeoutExpired:
        code = "time"
        try:
            os.killpg(child.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        try:
            out, err = child.communicate(timeout=10)
        except subprocess.TimeoutExpired:
            out, err = b"", b""
    return code, out[-20000:].decode("utf-8", "replace"), err[-20000:].decode("utf-8", "replace")


def environment(room, serial, **more):
    temporary = room / "tmp"
    shutil.rmtree(temporary, ignore_errors=True)
    temporary.mkdir(parents=True)
    return {**os.environ, "PATH": "/work/tools/no-symbols:" + os.environ.get("PATH", "/usr/bin"), "TMPDIR": "/tmp", "NODE_TEST_DIR": str(temporary), "TEST_SERIAL_ID": str(serial), "FORCE_COLOR": "0",
            "NO_COLOR": "1", "BUN_DEBUG_QUIET_LOGS": "1", "BUN_FEATURE_FLAG_INTERNAL_FOR_TESTING": "1",
            "BUN_GARBAGE_COLLECTOR_LEVEL": "0", **more}


def even(text, room):
    """Makes equal what differs from one run to the next: folders, times, process numbers, ports, addresses."""
    text = text.replace(f"{room}/cut/", "RUN/").replace(f"{room}/whole/", "RUN/").replace(str(room), "ROOM")
    text = re.sub(r"\(node:\d+\)|\(bun:\d+\)", "(node:PID)", text)
    text = re.sub(r"\b(pid|PID)([ :=]+)\d+", r"\1\2PID", text)
    text = re.sub(r"\b\d+(\.\d+)?\s?(ns|µs|ms|s)\b", "TIME", text)
    text = re.sub(r"0x[0-9a-fA-F]+", "ADDRESS", text)
    text = re.sub(r"\b((?:node|bun|internal):[\w/.-]+):\d+:\d+", r"\1:POSITION", text)
    text = re.sub(r"(::1|::|127\.0\.0\.1):\d{4,5}\b", r"\1:PORT", text)
    text = re.sub(r"(127\.0\.0\.1|localhost|\[::1?\]|0\.0\.0\.0)(:|, port: )\d+", r"\1\2PORT", text)
    text = re.sub(r"port(['\"]?[ :=]+)\d{4,5}\b", r"port\1PORT", text)
    return text


def unseen_errors(path, printed):
    printed = " ".join(printed.split())
    found = []
    for line in path.read_text(errors="replace").splitlines() if path.exists() else []:
        _, message, functions = [*line.split("\t"), "", ""][:3]
        sentence = " ".join(message.split()).split(". ")[0]
        shown = f"{message} [{' < '.join(functions.split(' < ')[:6])}]"
        if sentence not in printed and shown not in found:
            found.append(shown)
    return " || ".join(found[:20])


def first_difference(whole, cut):
    one, two = whole.splitlines(), cut.splitlines()
    for index in range(max(len(one), len(two))):
        left = one[index] if index < len(one) else "(nothing)"
        right = two[index] if index < len(two) else "(nothing)"
        if left != right:
            return f"{right.strip()[:200]}  [whole: {left.strip()[:100]}]"
    return ""


def part_of(text, code):
    for line in text.splitlines():
        if SAYS_GONE.search(line):
            keep = re.search(r"--keep=([^\s'\"`,]+)", line)
            if keep:
                return keep.group(1).rstrip(".)")
            named = re.search(r"([\w:./-]+) (?:was|were) (?:left out|removed)", line)
            return named.group(1) if named else "a part without a name"
    return f"no message, ends with {code}"


def flags_of(path):
    head = path.read_text(errors="replace")[:3000]
    found = re.search(r"^// Flags: (.*)$", head, re.M)
    return found.group(1).split() if found else []


def build(program, path, room, kind, flags):
    out = room / kind / "program"
    command = [program, "build", "--compile", "--sealed", str(path), "--outfile", str(out)]
    if flags:
        command.append("--compile-exec-argv=" + " ".join(flags))
    variables = environment(room, 0)
    if kind == "cut":
        variables["LOKMA_CUT"] = "tell"
    else:
        command.append("--no-cut")
    code, printed, errors = run(command, path.parent, variables, 120)
    return (out if code == 0 and out.exists() else None), f"exit {code}\n{printed}{errors}"


def check(program, name, serial):
    path = CHECKOUT / name
    room = pathlib.Path(f"/tmp/cut/{serial}")
    row = {"script": name, "verdict": "plain", "part": "", "uncut": "", "cut": "", "line": "", "size cut": "", "size uncut": "", "unseen": ""}
    detail = ""
    try:
        source = path.read_text(errors="replace")
        tested = "node:test" in source or "needs-test" in path.name
        variables = environment(room, serial, **({"BUN_TEST_DRAIN_EVENT_LOOP": "1"} if tested else {}))
        code, _, _ = run([program, "test" if tested else "run", f"--config={CONFIG}", str(path)], path.parent, variables)
        if code != 0:
            return row, detail
        flags = flags_of(path)
        whole, whole_said = build(program, path, room, "whole", flags)
        cut, cut_said = build(program, path, room, "cut", flags)
        if whole:
            row["size uncut"] = whole.stat().st_size
        if cut:
            row["size cut"] = cut.stat().st_size
        if not whole:
            row["verdict"], row["line"] = "compiled", "the whole program cannot be built"
            return row, detail
        if not cut:
            lines = [line for line in cut_said.splitlines()[1:] if line.strip()]
            reason = next((line for line in lines if "error" in line.lower()), lines[-1] if lines else "")
            row["verdict"], row["part"], row["line"] = "no build", "build", reason.strip()[:300]
            return row, cut_said[-4000:]

        def both():
            results = []
            for made in (whole, cut):
                told = room / "told"
                told.unlink(missing_ok=True)
                variables = environment(room, serial, NODE_SKIP_FLAG_CHECK="1", LOKMA_CUT_TOLD=str(told))
                code, printed, errors = run([str(made)], path.parent, variables)
                if made is cut:
                    row["unseen"] = row["unseen"] or unseen_errors(told, printed + "\n" + errors)
                results.append((code, even(printed, room), even(errors, room)))
            return results

        def judge(results):
            (whole_code, whole_out, whole_err), (cut_code, cut_out, cut_err) = results
            whole_text, cut_text = whole_out + "\n" + whole_err, cut_out + "\n" + cut_err
            gone = SAYS_GONE.search(cut_text) and not SAYS_GONE.search(whole_text)
            if gone or (cut_code == 134 and whole_code != 134):
                return "lost" if whole_code == 0 else "lost-both"
            if whole_code != 0:
                return "compiled" if results[0] == results[1] else "apart"
            if cut_code != 0:
                return "differs"
            return "same" if (whole_out, whole_err) == (cut_out, cut_err) else "output"

        results = both()
        verdict = judge(results)
        if verdict in COUNTED and not verdict.startswith("lost"):
            again = judge(both())
            if again != verdict:
                verdict = "unsteady"
        (whole_code, whole_out, whole_err), (cut_code, cut_out, cut_err) = results
        row["verdict"], row["uncut"], row["cut"] = verdict, whole_code, cut_code
        if verdict in COUNTED:
            row["part"] = "output differs" if verdict in ("output", "apart") else part_of(cut_err + "\n" + cut_out, cut_code)
            said = next((line for line in (cut_err + "\n" + cut_out).splitlines() if SAYS_GONE.search(line)), "")
            row["line"] = (said.strip() or first_difference(whole_err, cut_err) or first_difference(whole_out, cut_out))[:400]
            detail = (f"BUILD OF THE CUT PROGRAM\n{cut_said[-3000:]}\n\nWHOLE, exit {whole_code}\n{whole_out[-3000:]}\n{whole_err[-3000:]}"
                      f"\n\nCUT, exit {cut_code}\n{cut_out[-3000:]}\n{cut_err[-3000:]}\n")
        return row, detail
    except Exception as error:
        row["verdict"], row["line"] = "unsteady", f"the runner failed: {error}"[:300]
        return row, detail
    finally:
        shutil.rmtree(room, ignore_errors=True)


def main(program, listed, out):
    global ALONE
    out = pathlib.Path(out)
    (out / "details").mkdir(parents=True, exist_ok=True)
    names = [line for line in pathlib.Path(listed).read_text().splitlines() if re.search(r"\.[cm]?[jt]s$", line)]
    pathlib.Path("/tmp/cut").mkdir(exist_ok=True)
    if ALONE and run(["true"], "/tmp", dict(os.environ))[0] != 0:
        print("no namespaces of processes here, processes are stopped by their group")
        ALONE = None
    columns = ["script", "verdict", "part", "uncut", "cut", "line", "size cut", "size uncut", "unseen"]
    table = (out / "cut.tsv").open("w")
    table.write("\t".join(columns) + "\n")
    lock = threading.Lock()
    finished = 0

    def one(item):
        nonlocal finished
        serial, name = item
        row, detail = check(program, name, serial)
        with lock:
            table.write("\t".join(" ".join(str(row[column]).split()) for column in columns) + "\n")
            table.flush()
            if detail:
                (out / "details" / (name.replace("/", "_") + ".txt")).write_text(detail)
            finished += 1
            if row["verdict"] in COUNTED:
                print(f"{row['verdict']}\t{row['part']}\t{name}\t{row['line'][:160]}")
            if finished % 50 == 0:
                print(f"{finished} of {len(names)}", flush=True)

    numbered = list(enumerate(names, 1))
    alongside = [item for item in numbered if "/sequential/" not in item[1]]
    with concurrent.futures.ThreadPoolExecutor(int(os.environ.get("WIDTH", "4"))) as pool:
        list(pool.map(one, alongside))
    for item in numbered:
        if "/sequential/" in item[1]:
            one(item)
    table.close()


if __name__ == "__main__":
    main(*sys.argv[1:])
