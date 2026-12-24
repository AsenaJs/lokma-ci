"""Measures again what the README of the package says, with the finished program.

Every file and every console session of the README is taken out of its text and run. A session is right when the lines
that it shows come in this order. A size is right when the measured one rounds to the number in the README.

A claim that is looked for and not found is named ("not found: ...") and counts as "not run": then the README was changed,
and this file has to follow. A sentence that is meant to be gone is taken out of here on purpose.
"""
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
text = pathlib.Path(readme).read_text(encoding="utf-8")
flat = re.sub(r"\s+", " ", text)
cuts = system.startswith("linux")
marks = system == "linux-x64"
place = r"On Linux(?: x64(?: and arm64)?)?" if marks else r"On Linux(?: x64 and arm64)?"
rows = []
wrong = 0
absent = 0


def row(claim, answer, measured, fine=True):
    global wrong
    wrong += not fine
    rows.append((claim, answer if fine else "**WRONG**", measured))
    print(f"{'ok   ' if fine else 'WRONG'} {claim}: {measured}")


def run(command, seconds=60):
    process = subprocess.Popen(command, cwd=folder, env=environment, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, start_new_session=True)
    try:
        out = process.communicate(timeout=seconds)[0]
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        out = process.communicate()[0] + b"\nstopped after its time limit"
    return process.returncode, out.decode("utf-8", "replace")


def compiled(name, *flags):
    made = folder / f"made-{name}"
    code, out = run([str(lokma), "build", "--compile", *flags, f"{name}.ts", "--outfile", str(made)], 120)
    if code or not made.exists():
        return None, out
    size = made.stat().st_size
    made.unlink()
    return size, out


def says(claim, sentence):
    """Finds the sentence of a claim. When it is not there, the claim is named and was not measured."""
    global absent
    found = re.search(sentence, flat)
    if not found:
        absent += 1
        rows.append((claim, "**not run**", f"not found: {sentence}"))
        print(f"not run {claim}: not found: {sentence}")
    return found


def size(claim, sentence, bytes_, out=""):
    """`sentence` is a pattern whose only group is the number of megabytes."""
    found = says(claim, sentence)
    if not found:
        return
    stated = int(found[1])
    if bytes_ is None:
        row(claim, "", out.strip()[-300:], False)
    else:
        row(claim, "right", f"{bytes_:,} bytes, the README says {stated} MB", round(bytes_ / 1e6) == stated)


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


folder = pathlib.Path(tempfile.mkdtemp(prefix="claims.", dir=os.environ.get("EXAM_FOLDER") or os.environ.get("RUNNER_TEMP")))
try:
    names = folder / "names"
    names.mkdir()
    (names / "lokma").symlink_to(lokma)
    environment = {key: value for key, value in os.environ.items() if key not in ("CI", "GITHUB_ACTIONS", "CLAUDECODE", "FORCE_COLOR", "LOKMA_JIT", "LOKMA_CUT")}
    environment.update(HOME=str(folder / "home"), NO_COLOR="1", PATH=f"{names}{os.pathsep}{os.environ['PATH']}")
    blocks = re.findall(r"^```(\w+)\n(.*?)^```$", text, re.S | re.M)
    files = 0
    for language, body in blocks:
        named = re.match(r"// (\S+)\n", body)
        if language in ("ts", "js") and named:
            (folder / pathlib.Path(named[1]).name).write_text(body, encoding="utf-8")
            files += 1
    sessions = [body for language, body in blocks if language == "console"]
    row("files and sessions in the README", "found", f"{files} and {len(sessions)}")
    for command in ("lokma hello.ts npm", "lokma server.ts", "lokma db.ts", "lokma test", "lokma build --compile hello.ts --outfile hello",
                    "LOKMA_CUT=mark lokma build --compile --sealed hello.ts --outfile hello",
                    "LOKMA_CUT=mark lokma build --compile --sealed hidden.ts --outfile hidden"):
        if not any(f"$ {command}" in session.split("\n") for session in sessions):
            says(f"`{command}`", re.escape(f"$ {command}"))
    for session in sessions:
        if "LOKMA_CUT=" in session and not marks:
            rows.append((f"`{session.splitlines()[0][2:]}`", "does not apply", "Linux x64 alone"))
            continue
        for part in re.split(r"^\$ ", session, flags=re.M)[1:]:
            command, *shown = part.rstrip("\n").split("\n")
            code, out = run(["bash", "-c", command], 120)
            lines = iter(line.rstrip() for line in out.split("\n"))
            missing = [line for line in shown if line.strip() and not any(line.strip() == other.strip() for other in lines)]
            told = "as shown" if not missing else f"code {code}, line \"{missing[0]}\" did not come. It said: {out.strip()[:400]}"
            if not shown and code:
                missing, told = [command], f"code {code}: {out.strip()[:400]}"
            row(f"`{command}`", "right", told, not missing)

    (folder / "plain.ts").write_text('console.log("hello");\n')
    (folder / "speaks.ts").write_text('console.log(new Date(0).toLocaleDateString("de-DE", { month: "long", timeZone: "UTC" }));\n')
    whole = lokma.stat().st_size
    hello, out = compiled("plain")
    if cuts:
        size("hello, compiled", place + r" `hello` is about (\d+) MB", hello, out)
        speaks, out = compiled("speaks")
        size("a program that names a language, more than hello", r"it carries all of them and is about (\d+) MB larger", speaks and hello and speaks - hello, out)
        if says("--keep=locale:de keeps the languages", "`--keep=locale:de` keeps them"):
            kept, out = compiled("plain", "--keep=locale:de")
            row("--keep=locale:de keeps the languages", "right", f"{kept or 0:,} bytes", bool(kept and hello and kept > hello + 5_000_000))
        if says("--no-trim keeps everything", "`--no-trim` keeps everything"):
            everything, out = compiled("plain", "--no-trim")
            row("--no-trim keeps everything", "right", f"{everything or 0:,} bytes, lokma has {whole:,}", bool(everything and everything > whole * 0.9))
    if marks:
        environment["LOKMA_CUT"] = "mark"
        marked, out = compiled("plain", "--sealed")
        size("hello with LOKMA_CUT=mark", r"This `hello` is (\d+) MB", marked, out)
        if says("hidden.ts runs with the --keep that its message names", "With that `--keep` it runs"):
            (folder / "kept").mkdir()
            code, out = run(["bash", "-c", "lokma build --compile --sealed --keep=p:Bun.gzipSync hidden.ts --outfile kept/hidden && kept/hidden"], 120)
            row("hidden.ts runs with the --keep that its message names", "right", out.strip().split("\n")[-1][:200], code == 0 and out.strip().split("\n")[-1].isdigit())
        del environment["LOKMA_CUT"]
    if not cuts:
        if says("a compiled program is as large as the whole runtime", "On macOS,? a compiled program is as large as the whole runtime"):
            row("a compiled program is as large as the whole runtime", "right", f"{hello or 0:,} bytes, lokma has {whole:,}", bool(hello and hello > whole * 0.9))
        if says("--sealed and --trim end with a message", "`--sealed` and `--trim` end with a message there"):
            for flag in ("--sealed", "--trim"):
                made, out = compiled("plain", flag)
                row(f"{flag} ends with a message", "right", out.strip()[-200:], made is None and "only on Linux" in out)
    if system.startswith("linux"):
        newest = newest_glibc(lokma.read_bytes())
        stated = says("the oldest glibc", r"glibc (\d+)\.(\d+) or newer")
        if stated:
            row("the oldest glibc", "right", f"needs {newest[0]}.{newest[1]}, the README says {'.'.join(stated.groups())}", newest <= tuple(map(int, stated.groups())))
    code, out = run([str(lokma), "-p", "process.versions.jit ?? 'none'"])
    jit = out.strip().split("\n")[-1]
    without = "macOS runs without the JIT", r"On macOS(?: 0\.1)?[^.]*(?:without the JIT|JIT[^.]* off\b)"
    if says(*without):
        if system.startswith("darwin"):
            row(without[0], "right", f"the JIT is {jit}", jit != "on")
        else:
            rows.append((without[0], "does not apply", f"the JIT is {jit} here"))
    switch = says("the switch of the JIT", r"`LOKMA_JIT=(\w+)` turns it on")
    if switch:
        environment["LOKMA_JIT"] = switch[1]
        turned = run([str(lokma), "-p", "process.versions.jit"])[1].strip().split("\n")[-1]
        row(f"`{switch[0][1:-13]}` turns the JIT on", "right", turned, turned == "on")
finally:
    shutil.rmtree(folder, ignore_errors=True)

rows += [
    ("memory of the AsenaJS server, idle and under load", "not measured here", "needs a quiet computer, the numbers are those of the benchmark"),
    ("requests a second", "not measured here", "the same"),
    ("nearly pure JavaScript, 7 to 9 times slower", "not measured here", "the same"),
    ("the sizes of Bun", "not measured here", "Bun 1.5.0 is not part of this exam"),
    ("the start through Node", "not measured here", "needs the installed package"),
]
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
