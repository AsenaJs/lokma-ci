"""Watches which names and addresses a finished Lokma asks for by itself.

Linux: everything runs in a network of its own, where every address of the world leads back to it. A small name server
answers every question and writes the name down, and a packet socket sees every other address. Nothing gets out.
Where the environment names a proxy on this machine, one that writes down and refuses stands in its place.
macOS: a library that dyld loads into the program (watch-mac.c) writes down the names it asks for, the addresses, and the
programs it starts, with their arguments. Beside it tcpdump writes down the packets with the name of their process, where
that is allowed. The network is the real one.

First the watcher is watched: programs ask for names and for an address. When they are not seen, nothing else is
believed and the point is "not run".
"""
import ipaddress
import os
import pathlib
import re
import shutil
import signal
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time

lokma, system = sys.argv[1], sys.argv[2].replace("macos", "darwin")
mac = sys.platform == "darwin"
folder = pathlib.Path(tempfile.mkdtemp(prefix="watch.", dir=os.environ.get("EXAM_FOLDER") or os.environ.get("RUNNER_TEMP")))
seen = []
known = {}
own = {"lokma", "curl", "hello", "made", "bun", "node"}


def name_server(listener):
    """Answers every question for an IPv4 address with one of 198.18.0.0/15, and all others with nothing."""
    while True:
        question, asker = listener.recvfrom(4096)
        at, labels = 12, []
        while question[at]:
            labels.append(question[at + 1:at + 1 + question[at]].decode("ascii", "replace"))
            at += question[at] + 1
        name, (kind,) = ".".join(labels), struct.unpack_from(">H", question, at + 1)
        seen.append(name)
        address = known.setdefault(name, f"198.18.{len(known) // 250}.{len(known) % 250 + 1}")
        answer = b""
        if kind == 1:
            answer = b"\xc0\x0c" + struct.pack(">HHIH", 1, 1, 60, 4) + socket.inet_aton(address)
        listener.sendto(question[:2] + struct.pack(">HHHHH", 0x8180, 1, bool(answer), 0, 0) + question[12:at + 5] + answer, asker)


def packets(listener):
    """Writes down the target of every connection and every datagram that does not stay on this machine."""
    while True:
        packet, (_, kind, direction, *_) = listener.recvfrom(65535)
        if direction != socket.PACKET_OUTGOING:
            continue
        if kind == 0x0800:
            target, protocol, rest = ipaddress.ip_address(packet[16:20]), packet[9], packet[(packet[0] & 15) * 4:]
        elif kind == 0x86DD:
            target, protocol, rest = ipaddress.ip_address(packet[24:40]), packet[6], packet[40:]
        else:
            continue
        if target.is_loopback or protocol not in (6, 17):
            continue
        if protocol == 6 and rest[13] & 0x12 != 0x02:
            continue
        port, = struct.unpack_from(">H", rest, 2)
        name = next((name for name, address in known.items() if address == str(target)), None)
        seen.append(name or f"{target} port {port}")


def proxy(listener):
    """Stands where the environment names a proxy, writes down what is asked for and refuses it."""
    while True:
        peer, _ = listener.accept()
        with peer:
            peer.settimeout(2)
            try:
                first = peer.recv(4096).decode("latin-1").split("\r\n")
                target = first[0].split(" ")[1] if " " in first[0] else "?"
                if target.startswith("/"):
                    target = next((line[6:] for line in first if line.lower().startswith("host: ")), "?") + target
                seen.append(re.sub(r"^\w+://|:443$|(?<=\w)/.*$", "", target))
                peer.sendall(b"HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            except OSError:
                pass


def lines(process):
    """The same out of what tcpdump on macOS prints."""
    for line in process.stdout:
        found = re.search(r"\(([^)]*)\) IP6? (\S+) > (\S+?): (.*)", line)
        if not found or not {name for name in re.findall(r"e?proc ([^:,]+)", found[1])} & own:
            continue
        asked = re.search(r" (?:A|AAAA|HTTPS|SVCB)\? (\S+?)\. ", found[4])
        address, _, port = found[3].rpartition(".")
        if asked:
            seen.append(asked[1])
        elif " out" in f" {found[1]}" and not re.match(r"127\.|::1$|localhost", address) and port != "53":
            seen.append(f"{address} port {port}")


names = {}


def named(asked):
    """An address by the name that was answered with it, in this run or an earlier one."""
    address, port, _ = asked.partition(" port ")
    return names.get(address, asked) if port else asked


def asked_on_mac(text):
    """What the library has written down, as names and addresses. What a program is started with counts as asked for when
    it names a host, and a program that is made for the network counts by itself."""
    found = []
    for line in text.splitlines():
        what, which, _ = (line.split("\t") + ["", ""])[:3]
        if what == "answer":
            address, _, name = which.partition(" ")
            names[address] = name.rstrip(".")
        elif what == "name" and which not in ("", "localhost", "0.0.0.0", "::", "127.0.0.1", "::1"):
            found.append(which.rstrip("."))
        elif what == "address" and not re.match(r"127\.|::1 |::ffff:127\.|0\.0\.0\.0 |:: ", which):
            found.append(which)
        elif what == "program":
            path, _, arguments = which.partition(" ")
            if pathlib.Path(path).name in own - {"curl"} or pathlib.Path(path).name in ("sh", "bash", "zsh"):
                continue
            hosts = re.findall(r"\w+://([^/\s:'\"]+)", arguments)
            found += hosts or ([which[:120]] if pathlib.Path(path).name in ("curl", "wget", "git", "ssh", "nc", "open") else [])
    return found


def prepare():
    if mac:
        built = subprocess.run(["xcrun", "clang", "-arch", "arm64", "-arch", "arm64e", "-O1", "-dynamiclib", "-o", str(folder / "watch.dylib"),
                                str(pathlib.Path(__file__).resolve().with_name("watch-mac.c"))], capture_output=True, text=True)
        if built.returncode:
            print(f"watch: not run, the library for macOS does not compile: {built.stderr[:300]}")
            sys.exit(3)
        environment.update(DYLD_INSERT_LIBRARIES=str(folder / "watch.dylib"), WATCH_LOG=str(folder / "log"))
        if subprocess.run(["sudo", "-n", "true"], capture_output=True).returncode:
            return None
        process = subprocess.Popen(["sudo", "-n", "tcpdump", "-i", "pktap,all", "-n", "-l", "-k", "tcp[tcpflags] & tcp-syn != 0 or udp or ip6"],
                                   stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, errors="replace")
        threading.Thread(target=lines, args=(process,), daemon=True).start()
        time.sleep(3)
        return process
    for command in ("link set lo up", "route add local 0.0.0.0/0 dev lo", "-6 route add local ::/0 dev lo"):
        subprocess.run(["ip", *command.split()], check=not command.startswith("-6"))
    for name, content in (("resolv.conf", "nameserver 127.0.0.1\n"), ("nsswitch.conf", "passwd: files\ngroup: files\nhosts: files dns\n")):
        (folder / name).write_text(content)
        subprocess.run(["mount", "--bind", str(folder / name), os.path.realpath(f"/etc/{name}")], check=True)
    names = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    names.bind(("127.0.0.1", 53))
    threading.Thread(target=name_server, args=(names,), daemon=True).start()
    given = re.match(r"http://127\.0\.0\.1:(\d+)", environment.get("http_proxy", ""))
    if given:
        gate = socket.create_server(("127.0.0.1", int(given[1])))
        threading.Thread(target=proxy, args=(gate,), daemon=True).start()
    wire = socket.socket(socket.AF_PACKET, socket.SOCK_DGRAM, socket.ntohs(3))
    wire.bind(("lo", 3))
    threading.Thread(target=packets, args=(wire,), daemon=True).start()


def run(command, seconds=20, stop=None, where=None, **more):
    """Runs a command, waits for what it leaves behind, and gives what was asked for meanwhile and how it ended."""
    del seen[:]
    (folder / "log").unlink(missing_ok=True)
    process = subprocess.Popen(command, cwd=where or place, env={**environment, **more}, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, start_new_session=True)
    if stop:
        time.sleep(1.5)
        os.killpg(process.pid, stop)
    try:
        out = process.communicate(b".exit\n", timeout=seconds)[0]
        code = process.returncode
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        out, code = process.communicate()[0], "stopped"
    time.sleep(2 if mac else 0.7)
    if mac and (folder / "log").exists():
        seen.extend(asked_on_mac((folder / "log").read_text("utf-8", "replace")))
    return list(dict.fromkeys(named(one) for one in seen)), code, out.decode("utf-8", "replace")


helper = None
rows = []
wrong = 0
try:
    place = folder / "place"
    place.mkdir()
    (folder / "home").mkdir()
    environment = {key: value for key, value in os.environ.items()
                   if key not in ("BUN_ENABLE_CRASH_REPORTING", "DO_NOT_TRACK", "CI", "GITHUB_ACTIONS", "CLAUDECODE", "AGENT")}
    environment.update(HOME=str(folder / "home"), NO_COLOR="1", TERM="dumb")
    (place / "hello.ts").write_text('console.log("hello");\n')
    (place / "one.test.ts").write_text('import { expect, test } from "bun:test";\ntest("one", () => expect(1).toBe(1));\n')
    (place / "server.ts").write_text('Bun.serve({ port: 0, fetch: () => new Response("") });\n')
    (place / "package.json").write_text('{ "name": "watched", "scripts": { "say": "lokma hello.ts || echo no", "again": "bun -p 1", "ask": "lokma ask.ts" } }\n')
    helper = prepare()
    print(subprocess.run([lokma, "--revision"], env=environment, capture_output=True, text=True).stdout.strip())
    controls = {
        "a name": ('await require("node:dns/promises").lookup("control.lokma-exam.example").catch(() => {})', "control.lokma-exam.example"),
        "an address": ('const s = require("node:net").connect(8080, "192.0.2.7"); s.on("error", () => {}); setTimeout(() => s.destroy(), 1000)', "192.0.2.7 port 8080"),
    }
    controls = {what: (run([lokma, "-e", code])[0], wanted) for what, (code, wanted) in controls.items()}
    controls["a name asked by fetch"] = (run([lokma, "-e", 'await fetch("http://fetch.lokma-exam.example/").catch(() => {})'])[0], "fetch.lokma-exam.example")
    by_curl = ["curl", "-s", "-m", "2", "http://curl.lokma-exam.example/"]
    if mac:
        by_curl = [lokma, "-e", f"Bun.spawnSync({by_curl!r})"]
        (place / "ask.ts").write_text('await fetch("http://script.lokma-exam.example/").catch(() => {});\n')
        controls["a name asked by a script of package.json"] = (run([lokma, "run", "ask"])[0], "script.lokma-exam.example")
    controls["a name asked by curl"] = (run(by_curl)[0], "curl.lokma-exam.example")
    blind = [what for what, (found, wanted) in controls.items() if wanted not in found]
    if blind:
        print(f"watch: not run, the watcher does not see {', '.join(blind)}: {controls}")
        sys.exit(3)
    npm = ("registry.npmjs.org",)
    other = "bun-linux-x64" if mac else "bun-darwin-arm64"
    crash = 'require("bun:internal-for-testing").crash_handler.segfault()'
    testing = {"BUN_FEATURE_FLAG_INTERNAL_FOR_TESTING": "1", "BUN_GARBAGE_COLLECTOR_LEVEL": "0"}
    watched = [
        ("--version", [lokma, "--version"], (), {}),
        ("--revision", [lokma, "--revision"], (), {}),
        ("--help", [lokma, "--help"], (), {}),
        ("upgrade", [lokma, "upgrade"], (), {}),
        ("upgrade --stable", [lokma, "upgrade", "--stable"], (), {}),
        ("a program", [lokma, "hello.ts"], (), {}),
        ("a server, ended after 1.5 s", [lokma, "server.ts"], (), {"stop": signal.SIGTERM}),
        ("test", [lokma, "test"], (), {}),
        ("run, a script", [lokma, "run", "say"], (), {}),
        ("run, a script that calls bun", [lokma, "run", "again"], (), {}),
        ("repl", [lokma, "repl"], (), {}),
        ("install without packages", [lokma, "install"], npm, {}),
        ("build", [lokma, "build", "hello.ts", "--outdir", "out"], (), {}),
        ("build --compile", [lokma, "build", "--compile", "hello.ts", "--outfile", "made"], (), {}),
        ("the compiled program", ["./made"], (), {}),
        (f"build --compile --target={other}", [lokma, "build", "--compile", f"--target={other}", "hello.ts", "--outfile", "other"], (), {}),
        ("build --compile --target of another version", [lokma, "build", "--compile", f"--target={other}-v1.2.0", "hello.ts", "--outfile", "other"], (), {}),
        ("a crash", [lokma, "-e", crash], (), testing),
        ("a crash with BUN_ENABLE_CRASH_REPORTING=1", [lokma, "-e", crash], (), {**testing, "BUN_ENABLE_CRASH_REPORTING": "1"}),
        ("a server that gets SIGSEGV", [lokma, "server.ts"], (), {"stop": signal.SIGSEGV}),
        ("discord", [lokma, "discord"], (), {}),
        ("init --yes", ["bash", "-c", 'mkdir i && cd i && "$0" init --yes', lokma], npm, {}),
        ("create with a template that npm does not have", [lokma, "create", "_nowhere", "c"], npm, {}),
    ]
    if mac:
        (place / "i").mkdir()
        (place / "near").mkdir()
        (place / "near" / "package.json").write_text('{ "name": "near", "version": "1.0.0" }\n')
        watched = [("init --yes", [lokma, "init", "--yes"], npm, {"where": place / "i"}) if one[0] == "init --yes" else one for one in watched]
        watched.append(("install of a package beside it", [lokma, "install", "./near"], npm, {}))
    for what, command, allowed, more in watched:
        found, code, out = run(command, **more)
        bad = [one for one in found if one not in allowed]
        wrong += bool(bad)
        last = next((line for line in reversed(out.strip().split("\n")) if line.strip()), "")
        rows.append((what, "**WRONG**" if bad else "right", ", ".join(found) or "nothing", ", ".join(allowed) or "nothing", f"{code}", last[:100]))
        print(f"{'WRONG' if bad else 'right'} {what}: asked for {', '.join(found) or 'nothing'}; ended with {code}")
        if bad:
            print("    " + out.strip()[:1500].replace("\n", "\n    "))
finally:
    if helper:
        subprocess.run(["sudo", "-n", "kill", str(helper.pid)])
    if not mac:
        for name in ("resolv.conf", "nsswitch.conf"):
            subprocess.run(["umount", os.path.realpath(f"/etc/{name}")], stderr=subprocess.DEVNULL)
    shutil.rmtree(folder, ignore_errors=True)

table = [f"## Connections, {system}", "", "A stranger's environment: neither `BUN_ENABLE_CRASH_REPORTING` nor `DO_NOT_TRACK`. The watcher saw a name, an address, a name asked by fetch and one asked by curl first.", "",
         "| command | answer | asked for | allowed | ended with | its last line |", "|---|---|---|---|---|---|"]
table += ["| " + " | ".join(re.sub(r"\s+", " ", cell).replace("|", "\\|") for cell in one) + " |" for one in rows]
table += ["", f"**{wrong} wrong.**" if wrong else "**Nothing was asked for that the user did not ask for.**"]
print("\n" + "\n".join(table))
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
        summary.write("\n" + "\n".join(table) + "\n")
sys.exit(1 if wrong else 0)
