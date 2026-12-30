#!/usr/bin/env python3
"""Compare a released Lokma, a candidate and the stock bun on small programs.

    python3 run.py --old <lokma> --new <lokma> [--stock bun] [-j 6] [--out results.tsv]
                   [--forms run,c,cm,cb,ce,cs,s,sm,so] [name ...]

The forms s, sm and so build the candidate alone with --sealed (plain, --minify, --only-named-modules). Give the same
binary as --old and --new, and a REGRESSION is what the cut changes.

Programs live in the *.txt files beside this script, see README.md.
"""
import argparse, base64, concurrent.futures as cf, os, re, shutil, sqlite3, subprocess, sys, tempfile, pathlib

HERE = pathlib.Path(__file__).resolve().parent
HUB = HERE.parents[0]
LIMITED = str(HUB / "tools" / "limited")
FORMS = {
    "run": None,
    "c": [],
    "cm": ["--minify"],
    "cb": ["--bytecode"],
    "ce": ["--bytecode", "--format=esm"],
    "cs": ["--sourcemap"],
}
SEALED = {"s": [], "sm": ["--minify"], "so": ["--only-named-modules"]}
FORMS |= {form: [] if form == "so" else flags for form, flags in SEALED.items()}


def load(names):
    programs = []
    for source in sorted(HERE.glob("*.txt")):
        program = file = None
        for line in source.read_text().split("\n"):
            if line.startswith("=== "):
                head = line[4:].split()
                program = {"name": head[0], "files": {}, "opts": dict(w.split("=", 1) for w in head[1:])}
                programs.append(program)
                file = None
            elif line.startswith("--- "):
                file = line[4:].strip()
                program["files"][file] = []
            elif file:
                program["files"][file].append(line)
    if names:
        programs = [p for p in programs if any(re.fullmatch(n, p["name"]) for n in names)]
    else:
        programs = [p for p in programs if not p["name"].startswith("_planted")]
    seen = set()
    for p in programs:
        assert p["name"] not in seen, p["name"]
        seen.add(p["name"])
    return programs


def addons():
    global FIXTURES
    FIXTURES = pathlib.Path(tempfile.mkdtemp(prefix="brel-fix-", dir="/tmp"))
    source = HERE / "fixtures" / "addon.c"
    command = [LIMITED, "run", "clang", "-shared", "-fPIC", "-Os", "-s", str(source), "-o", str(FIXTURES / "addon.node")]
    subprocess.run(command, check=True, env=dict(os.environ, LIMIT_MEMORY="2G"))


def materialize(program, folder):
    for name, lines in program["files"].items():
        kind = None
        if name.endswith(" base64") or name.endswith(" sqlite"):
            name, kind = name.rsplit(" ", 1)
        path = folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        text = "\n".join(lines).rstrip("\n") + "\n"
        if kind == "base64":
            path.write_bytes(base64.b64decode(text))
        elif kind == "sqlite":
            db = sqlite3.connect(path)
            db.executescript(text)
            db.commit()
            db.close()
        else:
            path.write_text(text)
    for extra in program["opts"].get("copy", "").split(","):
        if extra:
            shutil.copy(FIXTURES / extra, folder / extra)


def limited(command, cwd, env, memory, seconds):
    full = dict(os.environ, NO_COLOR="1", LIMIT_MEMORY=memory, LIMIT_SECONDS=str(seconds), **env)
    full.pop("FORCE_COLOR", None)
    try:
        r = subprocess.run([LIMITED, "run", *command], cwd=cwd, env=full, capture_output=True, stdin=subprocess.DEVNULL, timeout=seconds + 600)
    except subprocess.TimeoutExpired:
        return "timeout", "", ""
    return r.returncode, r.stdout.decode("utf-8", "replace"), r.stderr.decode("utf-8", "replace")


def clean(text, root):
    text = text.replace(str(root), "$W")
    text = re.sub(r"\x1b\[[0-9;]*m", "", text)
    text = re.sub(r"Bun v\d+\.\d+\.\d+[^\n]*", "Bun vX", text)
    text = re.sub(r"\.bun-[0-9a-f-]{8,}|\.[0-9a-f]{16}-[0-9a-f]{8}\.", ".TMP.", text)
    text = re.sub(r"\((node|bun):\d+\)", r"(\1:PID)", text)
    text = re.sub(r"-[0-9a-z]{8}(?=\.(js|db|bin|txt|json|wasm|node|css|html|toml|yaml|cjs|ts)\b)", "-HASH", text)
    return text


def one(program, version, binary, form, work):
    root = work / program["name"] / f"{version}-{form}"
    src, out, empty = root / "src", root / "out", root / "empty"
    for folder in (src, out, empty):
        folder.mkdir(parents=True)
    materialize(program, src)
    opts = program["opts"]
    env = dict(e.split(":", 1) for e in opts.get("env", "").split(",") if e)
    args = [a for a in opts.get("args", "").split(",") if a]
    main = opts.get("main") or next(n.split(" ")[0] for n in program["files"] if re.match(r"main\.\w+$", n))
    seconds = int(opts.get("seconds", "20"))
    try:
        if form == "run":
            code, stdout, stderr = limited([binary, f"./{main}", *args], src, env, "2G", seconds)
        else:
            entries = [f"./{main}"] + [f"./{e}" for e in opts.get("entries", "").split(",") if e]
            build = [a for a in opts.get("build", "").split(",") if a]
            flags = ["--sealed", *SEALED[form]] if version == "new" and form in SEALED else FORMS[form]
            command = [binary, "build", "--compile", *flags, *build, *entries, "--outfile", str(out / "app")]
            code, stdout, stderr = limited(command, src, env, "4G", 120)
            if code != 0 or not (out / "app").exists():
                errors = [l for l in stderr.split("\n") if re.match(r"(error|warn)", l.strip())]
                return f"build:{code}", "", clean("\n".join(errors), root)
            cwd = src if opts.get("disk") else empty
            code, stdout, stderr = limited([str(out / "app"), *args], cwd, env, "2G", seconds)
        return str(code), clean(stdout, root), clean(stderr, root)
    finally:
        shutil.rmtree(root, ignore_errors=True)


def verdict(old, new, stock):
    if old == new:
        return "ok" if new == stock else "old"
    if old == stock:
        return "REGRESSION"
    if new == stock:
        return "fixed"
    return "changed"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--old", required=True)
    ap.add_argument("--new", required=True)
    ap.add_argument("--stock", default="bun")
    ap.add_argument("-j", type=int, default=6)
    ap.add_argument("--forms", default=",".join(form for form in FORMS if form not in SEALED))
    ap.add_argument("--out", default="/tmp/before-release.tsv")
    ap.add_argument("--details", default="/tmp/before-release.details")
    ap.add_argument("names", nargs="*")
    a = ap.parse_args()
    assert a.j <= 6
    binaries = {"old": os.path.abspath(a.old), "new": os.path.abspath(a.new), "stk": shutil.which(a.stock)}
    programs = load(a.names)
    addons()
    work = pathlib.Path(tempfile.mkdtemp(prefix="brel-", dir="/tmp"))
    jobs = [(p, f) for p in programs for f in p["opts"].get("forms", a.forms).split(",") if f in a.forms.split(",")]
    counts = {}
    details = pathlib.Path(a.details)
    details.mkdir(parents=True, exist_ok=True)
    with cf.ThreadPoolExecutor(a.j) as pool, open(a.out, "w") as table:
        table.write("program\tform\tverdict\told\tnew\tstock\n")

        def job(p, form):
            got = {v: one(p, v, b, form, work) for v, b in binaries.items()}
            return p, form, got

        for future in cf.as_completed([pool.submit(job, *j) for j in jobs]):
            p, form, got = future.result()
            v = verdict(got["old"], got["new"], got["stk"])
            counts[v] = counts.get(v, 0) + 1
            short = lambda r: f"{r[0]} {(r[1] + r[2]).strip()[:60]!r}"
            table.write(f"{p['name']}\t{form}\t{v}\t{short(got['old'])}\t{short(got['new'])}\t{short(got['stk'])}\n")
            table.flush()
            path = details / f"{p['name']}.{form}.txt"
            if v == "ok":
                path.unlink(missing_ok=True)
            else:
                path.write_text("".join(f"##### {k} exit={r[0]}\n--- stdout\n{r[1][:4000]}\n--- stderr\n{r[2][:4000]}\n" for k, r in got.items()))
                if v in ("REGRESSION", "changed"):
                    print(v, p["name"], form, flush=True)
    shutil.rmtree(work, ignore_errors=True)
    shutil.rmtree(FIXTURES, ignore_errors=True)
    print(f"{len(programs)} programs, {len(jobs)} cases, {counts}")


if __name__ == "__main__":
    main()
