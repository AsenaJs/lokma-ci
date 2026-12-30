import os, random, re, shutil, subprocess, sys, tempfile, time, argparse
here = os.path.dirname(os.path.abspath(__file__))
SAID = re.compile(r"left out of this executable|ERR_FEATURE_REMOVED|is(?: not|n't) in this executable")


def programs(paths):
    found = []
    for path in paths:
        for piece in re.split(r"^#### ", open(path, encoding="utf-8").read(), flags=re.M)[1:]:
            head, body = piece.split("\n", 1)
            parts = [p.strip() for p in re.split(r" ; |;$", head)]
            p = {"name": parts[0], "body": body, "env": {}, "files": {}, "flags": [], "both": [], "src": {}, "args": [], "ext": "ts", "stdin": "", "needs": ""}
            for part in parts[1:]:
                key, _, value = part.partition("=")
                if key == "env":
                    k, _, v = value.partition("=")
                    p["env"][k] = v
                elif key == "file":
                    k, _, v = value.partition("=")
                    p["files"][k] = v.replace("\\n", "\n")
                elif key == "src":
                    k, _, v = value.partition("=")
                    p["src"][k] = v.replace("\\n", "\n")
                elif key in ("flags", "args", "both"):
                    p[key] = value.split()
                elif key == "stdin":
                    p["stdin"] = value.replace("\\n", "\n")
                else:
                    p[key] = value
            found.append(p)
    return found


def combined(pool, count, seed):
    fit = [p for p in pool if p["ext"] == "ts" and not (p["env"] or p["files"] or p["flags"] or p["both"] or p["src"] or p["args"] or p["stdin"] or p["needs"]) and "exit" not in p and "process.exit" not in p["body"] and not re.match(r"uncaught|exit-events|error-stack|signals|console-trace|emit-warning|env-", p["name"])]
    chance = random.Random(seed)
    made = []
    for i in range(count):
        parts = chance.sample(fit, chance.choice([2, 3, 3, 4, 6]))
        made.append({**fit[0], "name": f"mix-{seed}-{i}", "body": "".join(f'import "./m{k}.ts";\n' for k in range(len(parts))), "modules": {f"m{k}.ts": f'console.log("## {p["name"]}");\n' + p["body"] + "\nawait new Promise(r => setTimeout(r, 30));\n" for k, p in enumerate(parts)}})
    return made


def clean(text, places):
    for place, name in places:
        text = text.replace(place, name)
    text = re.sub(r"0x[0-9a-f]+", "0xN", text)
    text = re.sub(r"\[[0-9.]+ ?m?s\]", "[T]", text)
    text = re.sub(r"\(node:\d+\)", "(node:N)", text)
    text = re.sub(r"\b(pid: |MINE |lastModified: )\d+", r"\1N", text)
    text = re.sub(r"(localhost|127\.0\.0\.1):\d{4,5}", r"\1:P", text)
    text = re.sub(r"WebKitFormBoundary\w+", "WebKitFormBoundaryN", text)
    text = re.sub(r"\(((?:node|internal|bun):[\w/]+):\d+:\d+\)", r"(\1:N)", text)
    text = re.sub(r"Date: \w+, \d+ \w+ \d+ [\d:]+ GMT", "Date: D", text)
    text = re.sub(r"conn-\d+-\w+", "conn-N", text)
    return text


def start(command, cwd, env, stdin, seconds):
    try:
        r = subprocess.run(command, cwd=cwd, env=env, input=stdin.encode(), stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=seconds)
        return r.returncode, r.stdout.decode("utf-8", "replace"), r.stderr.decode("utf-8", "replace")
    except subprocess.TimeoutExpired as e:
        return "time", (e.stdout or b"").decode("utf-8", "replace"), (e.stderr or b"").decode("utf-8", "replace")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("files", nargs="*")
    a.add_argument("--bun", default=os.environ.get("STOCK_BUN") or shutil.which("bun"))
    a.add_argument("--lokma", default=os.environ.get("LOKMA_BIN"))
    a.add_argument("--packages", default=os.environ.get("PACKAGES", ""))
    a.add_argument("--asena", default=os.environ.get("ASENA_PACKAGES", ""))
    a.add_argument("--only", default="")
    a.add_argument("--shard", default="0/1")
    a.add_argument("--out", required=True)
    a.add_argument("--stock-only", action="store_true")
    a.add_argument("--extra", default="")
    a.add_argument("--no-stock", action="store_true")
    a.add_argument("--mix", type=int, default=0)
    a.add_argument("--seed", type=int, default=1)
    o = a.parse_args()
    paths = o.files or sorted(os.path.join(here, f) for f in os.listdir(here) if re.match(r"[a-z]-.*\.txt$", f))
    index, count = map(int, o.shard.split("/"))
    todo = [p for p in programs(paths) if re.search(o.only, p["name"])]
    if o.mix:
        todo = combined(todo, o.mix, o.seed)
    todo = [p for i, p in enumerate(todo) if i % count == index]
    os.makedirs(o.out, exist_ok=True)
    base = {k: v for k, v in os.environ.items() if k in ("PATH", "HOME", "HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy", "NO_PROXY", "no_proxy", "BUN_CONFIG_REGISTRY", "NPM_CONFIG_REGISTRY", "GITHUB_API_DOMAIN", "BUN_ENABLE_CRASH_REPORTING", "XDG_RUNTIME_DIR", "PGHOST", "PGPORT", "MYSQL_HOST", "MYSQL_PORT", "REDIS_URL", "VALKEY_URL")}
    base.update({"LANG": "C.UTF-8", "TZ": "UTC", "BUN_ENABLE_CRASH_REPORTING": "0", "BUN_RUNTIME_TRANSPILER_CACHE_PATH": "0"})
    rows = []
    for p in todo:
        if (p["needs"] == "packages" and not o.packages) or (p["needs"] == "asena" and not o.asena):
            continue
        begun = time.time()
        work = os.path.realpath(tempfile.mkdtemp(prefix="sealed-", dir="/tmp"))
        base["TMPDIR"] = work
        if p["needs"] == "packages":
            os.symlink(o.packages, work + "/node_modules")
        if p["needs"] == "asena":
            os.symlink(o.asena, work + "/node_modules")
            open(work + "/tsconfig.json", "w").write('{"compilerOptions":{"target":"ESNext","module":"ESNext","moduleResolution":"bundler","experimentalDecorators":true,"emitDecoratorMetadata":true,"strict":true}}')
        src = f"{work}/prog.{p['ext']}"
        open(src, "w", encoding="utf-8").write(p["body"])
        for f, text in {**p["src"], **p.get("modules", {})}.items():
            open(f"{work}/{f}", "w", encoding="utf-8").write(text)
        env = {**base, **p["env"]}
        kinds = {}
        size = {}
        notes = {}
        ways = [] if o.no_stock else [("stock", [o.bun, src])]
        if not o.stock_only:
            ways += [("plain", None), ("sealed", ["--sealed", *p["flags"], *o.extra.split()])]
        for way, how in ways:
            cwd = f"{work}/{way}"
            os.mkdir(cwd)
            for f, text in p["files"].items():
                open(f"{cwd}/{f}", "w").write(text)
            if p["needs"] == "cert":
                for f in ("key.pem", "cert.pem"):
                    shutil.copy(f"{here}/{f}", cwd)
            command = how
            if way != "stock":
                exe = f"{work}/prog-{way}"
                code, out, err = start([o.lokma, "build", "--compile", *(how or []), src, *p["both"], "--outfile", exe], work, base, "", 40)
                notes[way] = out + err
                if code != 0 or not os.path.exists(exe):
                    kinds[way] = ("build " + str(code), "", out + err)
                    continue
                size[way] = os.path.getsize(exe)
                command = [exe]
            place = work if p["needs"] == "asena" and way == "stock" else cwd
            kinds[way] = start([*command, *p["args"]], place, env, p["stdin"], 12)
            if way != "stock":
                os.remove(exe)
            kinds[way] = tuple(clean(str(x), [(cwd, "CWD"), (f"{work}/prog-{way}", "EXE"), (work, "WORK"), (f"prog-{way}", "EXE")]) if i else x for i, x in enumerate(kinds[way]))
        shutil.rmtree(work)
        folder = f"{o.out}/{p['name']}"
        shutil.rmtree(folder, ignore_errors=True)
        os.makedirs(folder)
        for way, (code, out, err) in kinds.items():
            open(f"{folder}/{way}.out", "w").write(out + f"\n[exit {code}]\n")
            open(f"{folder}/{way}.err", "w").write(err)
        for way, text in notes.items():
            open(f"{folder}/{way}.build", "w").write(text)
        verdict = "-"
        if "sealed" in kinds:
            s, q = kinds["sealed"], kinds["plain"]
            said = SAID.search(s[2])
            if str(s[0]).startswith("build"):
                verdict = "refused" if not str(q[0]).startswith("build") else "no-build"
            elif s[:2] == q[:2]:
                verdict = "same" if s[2] == q[2] else "same+line" if said else "STDERR"
            else:
                verdict = "said" if said else "SILENT"
        stock = "-"
        if "stock" in kinds and "plain" in kinds:
            stock = "bun" if kinds["stock"][:2] == kinds["plain"][:2] else "not-bun"
        rows.append((p["name"], verdict, stock, str(kinds.get("sealed", kinds.get("stock"))[0]), str(size.get("sealed", 0)), str(size.get("plain", 0)), f"{time.time() - begun:.1f}"))
        print("\t".join(rows[-1]), flush=True)
    with open(f"{o.out}/result-{index}.tsv", "w") as f:
        f.writelines("\t".join(r) + "\n" for r in rows)


main()
