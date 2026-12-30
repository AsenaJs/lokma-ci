import json, re, sys
source, target = sys.argv[1], sys.argv[2]
never = r"^(exit|reallyExit|abort|kill|_kill|dlopen|execve|openInEditor|chdir|set(uid|gid|euid|egid|groups)|initgroups|umask|sleepSync|serve|spawn|spawnSync|shell|\$|build|cron|connect|listen|udpSocket|WebView|Terminal|stdin|stdout|stderr|prompt|send|disconnect|unhandled.*|watch|watchFile|gc|generateHeapSnapshot|shrink|mmap|jest|on|once|addListener|prependListener|prependOnceListener|removeAllListeners|openStdin|setSourceMapsEnabled|loadEnvFile|raw|hrtime|uptime|now|cpuUsage|memoryUsage|resourceUsage|threadCpuUsage|nextTick|setUncaughtExceptionCaptureCallback|stop|reload|random.*|getRandomValues|constrainedMemory|availableMemory|freemem|loadavg|tmpdir|createServer|Server|repl|assert|emitWarning|setServers|secrets|redis|s3|sql|postgres|SQL|lk_.*|sleep|fork|setFlagsFromString|crash|segfault|updateSettings|Worker)$"
seen = {}
for piece in open(source).read().split("#### mem-")[1:]:
    head = piece.split(" ", 1)[0]
    name, kind = head.rsplit("-", 1)
    if kind != "typeof" or name in ("console", "server", "websocket", "atomics"):
        continue
    make = re.search(r"const o = (.*);\nfor", piece).group(1)
    names = json.loads('"' + re.search(r'for \(const b of "(.*?)"\.slice', piece).group(1) + '"')
    members = [m for m in names[2:-2].split('", "') if not re.match(never, m[::-1])]
    seen[name] = (make, members)
out = []
for name, (make, members) in seen.items():
    for way, args in (("none", ""), ("text", "'a'"), ("two", "'a', {}")):
        if name in ("fs", "process", "bun") and way == "two":
            continue
        size = 40
        for at in range(0, len(members), size):
            part = json.dumps(" ".join(members[at:at + size]))
            out.append(f"""#### call-{name}-{way}-{at // size} ; ext=cjs
const show = v => v === null ? "null" : typeof v === "object" || typeof v === "function" ? Object.prototype.toString.call(v) : typeof v;
const fail = e => /left out|isn't in this executable/.test(String(e?.message)) ? "SAID" : "E " + e?.name + " " + (e?.code ?? "");
process.on("uncaughtException", e => console.log("late", fail(e))); process.on("unhandledRejection", e => console.log("late", fail(e)));
(async () => {{ for (const b of {part}.split(" ")) {{ const k = b.split("").reverse().join(""); let r; try {{ const o = {make}; if (typeof o[k] !== "function") r = "value"; else {{ let v = o[k]({args}); if (v && typeof v === "object" && typeof v.then === "function") {{ try {{ v = await Promise.race([v, new Promise(q => setTimeout(q, 60, "pending"))]); r = "P " + (v === "pending" ? v : show(v)); }} catch (e) {{ r = "PE " + fail(e); }} }} else r = show(v); }} }} catch (e) {{ r = fail(e); }} process.stdout.write(k + " " + r + "\\n"); }} process.exit(0); }})();
""")
open(target, "w").write("".join(out))
print(len(out))
