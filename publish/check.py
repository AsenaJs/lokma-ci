import hashlib
import json
import os
import pathlib
import re
import sys
import tarfile

MAIN = (pathlib.Path(__file__).resolve().parent.parent / "package-name").read_text().strip()
PREFIX = (pathlib.Path(__file__).resolve().parent.parent / "package-prefix").read_text().strip()
SYSTEMS = {
    PREFIX + "linux-x64": {"os": ["linux"], "cpu": ["x64"], "libc": ["glibc"], "magic": b"\x7fELF", "machine": (18, b"\x3e\x00")},
    PREFIX + "linux-arm64": {"os": ["linux"], "cpu": ["arm64"], "libc": ["glibc"], "magic": b"\x7fELF", "machine": (18, b"\xb7\x00")},
    PREFIX + "darwin-arm64": {"os": ["darwin"], "cpu": ["arm64"], "libc": None, "magic": b"\xcf\xfa\xed\xfe", "machine": (4, b"\x0c\x00\x00\x01")},
}
MAIN_FILES = {"package.json", "README.md", "LICENSES.md", "bin/lokma", "lib/find.js", "install.js"}
SYSTEM_FILES = {"package.json", "README.md", "LICENSES.md", "bin/lokma"}
DEPENDENCIES = ["dependencies", "devDependencies", "peerDependencies", "bundleDependencies", "bundledDependencies"]
REPOSITORY = "git+https://github.com/AsenaJs/lokma.git"
HOME_PATH = re.compile(rb"(?:/home/|/Users/|[A-Z]:\\Users\\)(?!(?:runner|user|username|me|you)\b)[A-Za-z0-9_][A-Za-z0-9_.-]*[/\\]")
PERSONAL_ADDRESS = re.compile(rb"[\w.+-]+@(?:gmail|outlook|hotmail|yahoo|icloud|proton|protonmail)\.[a-z]{2,4}")


INSTALL = f"npm install -g {MAIN}".encode()
BARE_NAME = re.compile(rb"(?:(?:npm|pnpm|yarn|bun) +(?:global +)?(?:install|add|i|x)|npx|bunx)(?: +-[^ \n`]+)* +lokma(?![-\w/]|\.\w)")


def no_bare_name(path, name, content):
    found = BARE_NAME.search(content)
    ready(path, not found, f"{name} says `{found.group().decode(errors='replace') if found else ''}`, and `lokma` is not our package")


def require(holds, message):
    if not holds:
        sys.exit(f"refused: {message}")


def ready(path, holds, message):
    if holds:
        return
    require(os.environ.get("DRY_RUN") == "true", f"{path.name}: {message}")
    message = f"{path.name}: {message}. These packages cannot be published."
    print(f"::warning::{message}")
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            summary.write(f"## {message}\n\n")


def file_name(name, version):
    return f"{name.removeprefix('@').replace('/', '-')}-{version}.tgz"


def printed_sums(log):
    sums = {}
    for found in re.finditer(r"^\S+Z SHA256 +([0-9a-f]{64}) +\*?(\S+)[ \t\r]*$", log, re.M):
        digest, name = found.group(1), os.path.basename(found.group(2))
        require(sums.setdefault(name, digest) == digest, f"the log prints two sums for {name}")
    return sums


def read(path):
    files = {}
    with tarfile.open(path, "r:gz") as archive:
        for member in archive.getmembers():
            require(member.isfile(), f"{path.name}: {member.name} is not a plain file")
            parts = member.name.split("/")
            require(parts[0] == "package" and ".." not in parts and "" not in parts, f"{path.name}: odd path {member.name}")
            name = "/".join(parts[1:])
            require(name not in files, f"{path.name}: {name} twice")
            files[name] = (member.size, member.mode, archive.extractfile(member).read())
            if name == "package.json":
                require(member.size <= 65536, f"{path.name}: package.json is too large")
    require("package.json" in files, f"{path.name}: no package.json")
    return files, json.loads(files["package.json"][2])


def nothing_private(path, files):
    for name, (_, _, content) in files.items():
        for what, pattern in [("a home folder of a computer that is not the runner", HOME_PATH), ("a personal mail address", PERSONAL_ADDRESS)]:
            found = sorted(set(pattern.findall(content)))
            require(not found, f"{path.name}: {name} holds {what}: {[item.decode(errors='replace') for item in found[:5]]}")


def check(path, name, version, commit, files, manifest):
    require(manifest.get("name") == name, f"{path.name}: the name is {manifest.get('name')}")
    require(manifest.get("version") == version, f"{path.name}: the version is {manifest.get('version')}, not {version}")
    require(manifest.get("repository", {}).get("url") == REPOSITORY, f"{path.name}: another repository")
    for key in DEPENDENCIES:
        require(key not in manifest, f"{path.name}: has {key}")
    expected = MAIN_FILES if name == MAIN else SYSTEM_FILES
    require(set(files) == expected, f"{path.name}: files are {sorted(files)}, expected {sorted(expected)}")
    require(files["bin/lokma"][1] & 0o111 == 0o111, f"{path.name}: bin/lokma is not executable")
    licenses = files["LICENSES.md"][2]
    require(f"<https://github.com/AsenaJs/lokma/tree/{commit}>".encode() in licenses and b"__LOKMA_COMMIT__" not in licenses, f"{path.name}: LICENSES.md does not link Lokma's source at {commit}")
    nothing_private(path, files)
    if name == MAIN:
        readme = files["README.md"][2]
        no_bare_name(path, "README.md", readme)
        ready(path, INSTALL in readme, f"README.md does not give the command {INSTALL.decode()}")
        ready(path, not re.search(rb"not\s+published", readme), "README.md still says that Lokma is not published")
        require(manifest.get("scripts") == {"postinstall": "node install.js"}, f"{path.name}: other scripts")
        require(manifest.get("bin") == {"lokma": "bin/lokma"}, f"{path.name}: another bin")
        require("publishConfig" not in manifest, f"{path.name}: has publishConfig")
        wanted = {system: version for system in SYSTEMS}
        require(manifest.get("optionalDependencies") == wanted, f"{path.name}: optionalDependencies are not the three at {version}")
    else:
        system = SYSTEMS[name]
        for key in ["scripts", "bin", "optionalDependencies"]:
            require(key not in manifest, f"{path.name}: has {key}")
        require(manifest.get("publishConfig") == {"access": "public"}, f"{path.name}: another publishConfig")
        for key in ["os", "cpu", "libc"]:
            require(manifest.get(key) == system[key], f"{path.name}: {key} is {manifest.get(key)}")
        start = files["bin/lokma"][2]
        ready(path, INSTALL in files["bin/lokma"][2], f"bin/lokma does not hold the command {INSTALL.decode()}, which lokma upgrade has to give")
        no_bare_name(path, "bin/lokma", files["bin/lokma"][2])
        offset, machine = system["machine"]
        require(start.startswith(system["magic"]) and start[offset : offset + len(machine)] == machine, f"{path.name}: bin/lokma is not a program for {name}")


def main():
    folder = pathlib.Path(sys.argv[1])
    log = pathlib.Path(sys.argv[2]).read_text(errors="replace")
    present = sorted(entry.name for entry in folder.iterdir())
    versions = {found.group(1) for name in present if (found := re.fullmatch(re.escape(file_name(MAIN, "")[: -len("-.tgz")]) + r"-(\d+\.\d+\.\d+)\.tgz", name))}
    require(len(versions) == 1, f"no single {file_name(MAIN, '<version>')} among {present}")
    version = versions.pop()
    names = [*SYSTEMS, MAIN]
    expected = sorted(file_name(name, version) for name in names)
    require(present == expected, f"the artifact holds {present}, expected {expected}")
    sums = printed_sums(log)
    commits = re.findall(r"^\S+Z SOURCE +([0-9a-f]{40})[ \t\r]*$", log, re.M)
    require(len(commits) == 1, f"the log prints {len(commits)} lines SOURCE <commit>, expected one")
    report = []
    lines = []
    for name in names:
        path = folder / file_name(name, version)
        with path.open("rb") as file:
            digest = hashlib.file_digest(file, "sha256").hexdigest()
        require(sums.get(path.name) == digest, f"{path.name}: sha256 is {digest}, the log of the run printed {sums.get(path.name)}")
        files, manifest = read(path)
        check(path, name, version, commits[0], files, manifest)
        report += [f"### {name} {version}", "", f"`{path.name}`, {path.stat().st_size:,} bytes, sha256 `{digest}`", "", "| file | bytes |", "|---|---|"]
        report += [f"| {file} | {size:,} |" for file, (size, _, _) in sorted(files.items())]
        report.append("")
        lines.append(f"{digest}  {path.name}")
    text = "\n".join(report)
    print(text)
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            summary.write(text + "\n")
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            output.write(f"version={version}\nsums<<SUMS\n" + "\n".join(lines) + "\nSUMS\n")


main()
