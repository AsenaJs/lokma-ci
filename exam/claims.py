"""Measures again what the README of the package says, with the finished program.

Every file and every console session of the README is taken out of its text and run. A session is right when the lines
that it shows come in this order. A size is right when the measured one rounds to the number in the README.

Which sentences are looked for stands in `claims.tsv` alone. One that is not found is named ("not found: ...") and counts as
"not run": then the README was changed, and the list has to follow.
"""
import functools
import os
import pathlib
import re
import shutil
import signal
import struct
import subprocess
import sys
import tempfile

lokma, system, readme = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2].replace("macos", "darwin"), sys.argv[3]
here = pathlib.Path(__file__).resolve().parent
text = pathlib.Path(readme).read_text(encoding="utf-8")
flat = re.sub(r"\s+", " ", text)
rows = []
wrong = 0
absent = 0


def row(claim, fine, measured, answer="right"):
    global wrong
    wrong += not fine
    rows.append((claim, answer if fine else "**WRONG**", measured))
    print(f"{'ok   ' if fine else 'WRONG'} {claim}: {measured}")


def run(command, seconds=60, **more):
    process = subprocess.Popen(command, cwd=folder, env={**environment, **more}, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, start_new_session=True)
    try:
        out = process.communicate(timeout=seconds)[0]
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        out = process.communicate()[0] + b"\nstopped after its time limit"
    return process.returncode, out.decode("utf-8", "replace")


def last(out):
    return out.strip().split("\n")[-1]


@functools.lru_cache(maxsize=None)
def compiled(name, *options, start=False):
    """Compiles a program with these flags and variables. Gives its size, or None, and what was said, or what it says when it is started."""
    made = folder / "made" / name
    made.parent.mkdir(exist_ok=True)
    variables = dict(option.split("=", 1) for option in options if not option.startswith("-"))
    flags = [option for option in options if option.startswith("-")]
    code, out = run([str(lokma), "build", "--compile", *flags, f"{name}.ts", "--outfile", str(made)], 120, **variables)
    if code or not made.exists():
        return None, out
    bytes_ = made.stat().st_size
    if start:
        code, out = run([str(made)])
        bytes_ = None if code else bytes_
    made.unlink()
    return bytes_, out


def rounds(bytes_, stated):
    """Whether so many bytes are the megabytes that the README states, with as many digits behind the point as it has."""
    digits = len(stated.partition(".")[2])
    return round(bytes_ / 1e6, digits) == float(stated)


def newest_glibc(data):
    """The newest version of the C library that the program asks for, out of its table of needed versions."""
    start, = struct.unpack_from("<Q", data, 40)
    width, count, names = struct.unpack_from("<HHH", data, 58)
    sections = [struct.unpack_from("<IIQQQQIIQQ", data, start + i * width) for i in range(count)]
    versions = []
    for section in sections:
        if section[1] == 0x6FFFFFFE:
            strings = data[sections[section[6]][4]:][:sections[section[6]][5]]
            at = section[4]
            for _ in range(section[7]):
                _, many, _, first, following = struct.unpack_from("<HHIII", data, at)
                here = at + first
                for _ in range(many):
                    _, _, _, name, after = struct.unpack_from("<IHHII", data, here)
                    found = re.match(rb"GLIBC_(\d+)\.(\d+)", strings[name:strings.index(b"\0", name)])
                    if found:
                        versions.append(tuple(map(int, found.groups())))
                    here += after
                at += following
    return max(versions)


def size(found, name, *options):
    bytes_, out = compiled(name, *options)
    if bytes_ is None:
        return False, out.strip()[-300:]
    return rounds(bytes_, found[1]), f"{bytes_:,} bytes, the README says {found[1]} MB"


def more(found, name, _, other):
    (one, out), (two, _) = compiled(name), compiled(other)
    if one is None or two is None:
        return False, out.strip()[-300:]
    return rounds(one - two, found[1]), f"{one - two:,} bytes, the README says {found[1]} MB"


def keeps(_, name, *options):
    (one, out), (two, _) = compiled(name, *options), compiled(name)
    if one is None or two is None:
        return False, out.strip()[-300:]
    return one > two + 1_000_000, f"{one:,} bytes, without it {two:,}"


def whole(_, name, *options):
    bytes_, out = compiled(name, *options)
    if bytes_ is None:
        return False, out.strip()[-300:]
    return bytes_ > lokma.stat().st_size * 0.9, f"{bytes_:,} bytes, lokma has {lokma.stat().st_size:,}"


def refuses(_, name, *options):
    bytes_, out = compiled(name, *options)
    return bytes_ is None and "not there yet for this system" in out, out.strip()[-200:]


def runs(_, name, *options):
    bytes_, out = compiled(name, *options, start=True)
    return bytes_ is not None, last(out)[:200]


def glibc(found):
    newest = newest_glibc(lokma.read_bytes())
    return newest <= tuple(map(int, found[1].split("."))), f"needs {newest[0]}.{newest[1]}, the README says {found[1]}"


def jit(found, what):
    variables = {"LOKMA_JIT": found[1]} if what == "switch" else {}
    state = last(run([str(lokma), "-p", "process.versions.jit ?? 'none'"], **variables)[1])
    wanted = found[2] if what == "switch" else found[1] or found[2]
    return state == wanted, f"the JIT is {state}"


def session(_):
    return None


def elsewhere(_):
    return None


measures = {one.__name__: one for one in (size, more, keeps, whole, refuses, runs, glibc, jit, session, elsewhere)}
claims = [line.split("\t") for line in (here / "claims.tsv").read_text(encoding="utf-8").splitlines()[1:] if line]
for claim in claims:
    if len(claim) != 3 or claim[1].split(" ")[0] not in measures or not set(claim[0].split(" ")) <= {"all", "linux-x64", "linux-arm64", "darwin-arm64"}:
        sys.exit(f"claims.tsv: this line cannot be read: {claim}")

folder = pathlib.Path(tempfile.mkdtemp(prefix="claims.", dir=os.environ.get("EXAM_FOLDER") or os.environ.get("RUNNER_TEMP")))
try:
    names = folder / "names"
    names.mkdir()
    (names / "lokma").symlink_to(lokma)
    environment = {key: value for key, value in os.environ.items() if key not in ("CI", "GITHUB_ACTIONS", "CLAUDECODE", "FORCE_COLOR", "LOKMA_JIT", "LOKMA_CUT")}
    environment.update(HOME=str(folder / "home"), NO_COLOR="1", PATH=f"{names}{os.pathsep}{os.environ['PATH']}")
    for program in (here / "claims").iterdir():
        shutil.copy(program, folder)
    blocks = re.findall(r"^```(\w+)\n(.*?)^```$", text, re.S | re.M)
    files = 0
    for language, body in blocks:
        named = re.match(r"// (\S+)\n", body)
        if language in ("ts", "js") and named:
            (folder / pathlib.Path(named[1]).name).write_text(body, encoding="utf-8")
            files += 1
    sessions = [body for language, body in blocks if language == "console"]
    row("files and sessions in the README", True, f"{files} and {len(sessions)}", "found")
    systems = {sentence.strip("`"): where.split(" ") for where, what, sentence in claims if what == "session"}
    shown_commands = set()
    for one in sessions:
        parts = [part.rstrip("\n").split("\n") for part in re.split(r"^\$ ", one, flags=re.M)[1:]]
        shown_commands.update(part[0] for part in parts)
        elsewhere_only = [part[0] for part in parts if not {"all", system} & set(systems.get(part[0], ["all"]))]
        if elsewhere_only:
            rows.append((f"`{elsewhere_only[0]}`", "does not apply", "only for " + " ".join(systems[elsewhere_only[0]])))
            continue
        for command, *shown in parts:
            code, out = run(["bash", "-c", command], 120)
            lines = iter(line.strip() for line in out.split("\n"))
            missing = [line for line in shown if line.strip() and not any(line.strip() == other for other in lines)]
            told = "as shown"
            if missing:
                told = f"code {code}, line \"{missing[0]}\" did not come. It said: {out.strip()[:400]}"
            elif not shown and code:
                missing, told = [command], f"code {code}: {out.strip()[:400]}"
            row(f"`{command}`", not missing, told)
    for where, what, sentence in claims:
        if not {"all", system} & set(where.split(" ")):
            continue
        measure, *options = what.split(" ")
        found = sentence.strip("`") in shown_commands if measure == "session" else re.search(sentence, flat)
        if not found:
            absent += 1
            rows.append((what if measure != "session" else sentence, "**not run**", f"not found: {sentence}"))
            print(f"not run {what}: not found: {sentence}")
        elif measure == "elsewhere":
            rows.append((found[0], "not measured here", "needs a quiet computer, Bun or an installed package"))
        elif measure != "session":
            fine, told = measures[measure](found, *options)
            row(found[0], fine, told)
finally:
    shutil.rmtree(folder, ignore_errors=True)

table = [f"## Claims of the README, {system}", "", "| claim | answer | measured |", "|---|---|---|"]
table += ["| " + " | ".join(re.sub(r"\s+", " ", cell).replace("|", "\\|") for cell in one) + " |" for one in rows]
if wrong:
    verdict = f"**Failed: {wrong} wrong, {absent} not run.**"
elif absent:
    verdict = f"**Not decided: nothing wrong, but {absent} not run.**"
else:
    verdict = "**Passed: every claim that this machine can measure is right.**"
table += ["", verdict]
print("\n" + "\n".join(table))
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
        summary.write("\n" + "\n".join(table) + "\n")
sys.exit(1 if wrong else 3 if absent else 0)
