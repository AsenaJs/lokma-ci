import base64
import hashlib
import io
import json
import re
import subprocess
import tarfile
import urllib.error
import urllib.parse
import urllib.request

PRETTIER = ("prettier/prettier", "cdd17f2288b28b170a76416c72dac56e3ea5daff")
ESLINT = "9.39.5"
FILES = ["LICENSE", "LICENSE.md", "LICENSE.txt", "license", "license.md", "License", "License.md", "LICENCE", "LICENCE.md", "LICENSE-MIT", "COPYING"]

NPM = {
    "esquery": "eslint",
    "@eslint-community/regexpp": "4.5.0",
    "@eslint-community/eslint-utils": "4.4.0",
    "levn": "^0.4",
    "natural-compare": "eslint",
    "ts-api-utils": "^2",
    "@eslint/eslintrc": "2.0.2",
    "optionator": "eslint",
    "globals": "16.5.0",
    "espree": "eslint",
    "@eslint/plugin-kit": "eslint",
    "@eslint/config-array": "eslint",
    "@eslint/config-helpers": "eslint",
    "@eslint/compat": "^1",
    "jsx-ast-utils": "^3",
    "prettier-linter-helpers": "1.0.1",
    "diff-match-patch": "^1",
    "fast-diff": "1.3.0",
    "postcss-scss": "prettier",
    "postcss-less": "prettier",
    "postcss-selector-parser": "2.2.3",
    "postcss-media-query-parser": "0.2.3",
    "postcss-values-parser": "2.0.1",
    "angular-html-parser": "prettier",
    "@glimmer/syntax": "prettier",
    "simple-html-tokenizer": "^0.5",
    "@angular/compiler": "prettier",
    "yaml-unist-parser": "prettier",
    "angular-estree-parser": "prettier",
    "@handlebars/parser": "^2",
    "sort-package-json": "3.7.1",
    "git-hooks-list": "^4",
    "jest-docblock": "prettier",
    "@babel/generator": "prettier",
    "micromark": "^4",
    "editorconfig-without-wasm": "prettier",
    "narrow-emojis": "prettier",
    "@trivago/prettier-plugin-sort-imports": "^5",
    "@ianvs/prettier-plugin-sort-imports": "^4",
    "prettier-plugin-svelte": "4.1.1",
    "prettier-plugin-tailwindcss": "^0.7",
    "svelte": "^5.57",
    "jest-mock": "^30",
    "eslint-plugin-unicorn": "^61",
    "eslint-plugin-react-perf": "^3",
    "eslint-plugin-jsx-a11y": "^6",
    "@next/eslint-plugin-next": "^15",
    "eslint-plugin-jest": "^29",
    "@vitest/eslint-plugin": "^1",
    "eslint-plugin-promise": "^7",
    "eslint-plugin-es-x": "^9",
    "aria-query": "^5",
    "@yarnpkg/extensions": "^2",
}

REPOSITORIES = [
    ("mimalloc", "microsoft/mimalloc", "v2.1.7", ["LICENSE"]),
    ("ls-hpack", "litespeedtech/ls-hpack", "v2.3.3", ["LICENSE"]),
    ("picohttpparser", "h2o/picohttpparser", "HEAD", ["picohttpparser.c"]),
    ("libspng", "randy408/libspng", "v0.7.4", ["LICENSE"]),
    ("stb_image", "nothings/stb", "013ac3beddff3dbffafd5177e7972067cd2b5083", ["LICENSE"]),
    ("uucode", "jacobsandlund/uucode", "HEAD", ["LICENSE.md", "LICENSE"]),
    ("tigerbeetle", "tigerbeetle/tigerbeetle", "532c8b70b9142c17e07737ab6d3da68d7500cbca", ["LICENSE"]),
    ("llvm-libcxxabi", "llvm/llvm-project", "llvmorg-19.1.0", ["libcxxabi/LICENSE.TXT"]),
    ("libbase64", "aklomp/base64", "v0.5.2", ["LICENSE"]),
    ("v8", "v8/v8", "HEAD", ["LICENSE"]),
    ("typescript-go", "microsoft/typescript-go", "HEAD", ["LICENSE"]),
    ("typescript-go-notice", "microsoft/typescript-go", "HEAD", ["NOTICE.txt"]),
    ("rheia", "lithdew/rheia", "162293d0f0e8d6572a8954c0add83f13f76b3cc6", ["LICENSE"]),
    ("zhp", "frmdstryr/zhp", "a4b5700c289c3619647206144e10fb414113a888", ["LICENSE"]),
    ("zhp-source-header", "frmdstryr/zhp", "a4b5700c289c3619647206144e10fb414113a888", ["src/websocket.zig"]),
    ("oxc-toml", "oxc-project/oxc-toml", "HEAD", ["LICENSE", "LICENSE.md"]),
    ("biome", "biomejs/biome", "HEAD", ["LICENSE-MIT"]),
    ("rcedit", "electron/rcedit", "v2.0.0", ["LICENSE"]),
]


def read(url):
    request = urllib.request.Request(url, headers={"User-Agent": "license-texts"})
    try:
        with urllib.request.urlopen(request, timeout=60) as answer:
            return answer.read(200_000_000)
    except (urllib.error.URLError, TimeoutError):
        return None


def metadata(name):
    body = read("https://registry.npmjs.org/" + urllib.parse.quote(name, safe="@"))
    return json.loads(body) if body else None


def number(version):
    found = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", version)
    return tuple(int(x) for x in found.groups()) if found else None


def highest(versions, wanted):
    alternatives = []
    for part in wanted.split("||"):
        found = re.fullmatch(r"\s*[\^~]?\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?\s*", part)
        if not found:
            continue
        low = tuple(int(x or 0) for x in found.groups())
        fixed = 1 if low[0] else 2
        alternatives += [v for v in versions if (n := number(v)) and n >= low and n[:fixed] == low[:fixed]]
    return max(alternatives, key=number) if alternatives else None


def refs(repository):
    out = subprocess.run(["git", "ls-remote", f"https://github.com/{repository}"], capture_output=True, text=True, timeout=120)
    found = {}
    for line in out.stdout.splitlines():
        sha, _, ref = line.partition("\t")
        found[ref] = sha
    return found


def commit_of(found, names):
    for name in names:
        for ref in (f"refs/tags/{name}^{{}}", f"refs/tags/{name}"):
            if ref in found:
                return found[ref], f"tag {name}"
    return None, None


count = 0


def emit(name, version, url, commit, how, body):
    global count
    count += 1
    print(f"TEXT {count} name={name} version={version} commit={commit} sha256={hashlib.sha256(body).hexdigest()} how={how.replace(' ', '_')} url={url}")
    encoded = base64.b64encode(body).decode()
    for start in range(0, len(encoded), 120):
        print(f"B64 {count} {encoded[start:start + 120]}")


def from_repository(repository, commit, paths):
    for path in paths:
        url = f"https://raw.githubusercontent.com/{repository}/{commit}/{path}"
        body = read(url)
        if body:
            return url, body
    return None, None


def from_tarball(name, version, document):
    dist = document["versions"][version]["dist"]
    body = read(dist["tarball"])
    if not body:
        return []
    algorithm, _, digest = dist["integrity"].partition("-")
    if base64.b64encode(hashlib.new(algorithm, body).digest()).decode() != digest:
        print(f"MISSING {name} {version}: the tarball does not match the registry's sum")
        return []
    texts = []
    with tarfile.open(fileobj=io.BytesIO(body), mode="r:gz") as archive:
        for member in archive.getmembers():
            parts = member.name.split("/")
            if member.isfile() and len(parts) == 2 and re.match(r"(?i)(licen[cs]e|copying|notice)", parts[1]) and member.size < 500_000:
                texts.append((dist["tarball"], archive.extractfile(member).read()))
    return texts


def pinned_by_prettier():
    body = read(f"https://raw.githubusercontent.com/{PRETTIER[0]}/{PRETTIER[1]}/package.json")
    package = json.loads(body)
    return {**package.get("devDependencies", {}), **package.get("dependencies", {})}


TOOLS = [("pnpm", "9.15.9"), ("pnpm", "10.18.0"), ("yarn", "1.22.22"), ("@yarnpkg/cli-dist", "4.9.2")]


def main():
    for name, version in TOOLS:
        document = metadata(name)
        entry = document["versions"].get(version) if document else None
        print(f"TOOL {name} {version} {entry['dist']['integrity'] if entry else 'not at the registry'}")
    prettier = pinned_by_prettier()
    eslint = metadata("eslint")["versions"][ESLINT]["dependencies"]
    for name, wanted in NPM.items():
        document = metadata(name)
        if not document:
            print(f"MISSING {name}: not at the registry")
            continue
        if wanted == "prettier":
            wanted = prettier.get(name)
        elif wanted == "eslint":
            wanted = eslint.get(name)
        if not wanted:
            print(f"MISSING {name}: no version is named for it")
            continue
        version = wanted if wanted in document["versions"] else highest(list(document["versions"]), wanted)
        if not version:
            print(f"MISSING {name}: no version matches {wanted}")
            continue
        entry = document["versions"][version]
        repository = entry.get("repository") or document.get("repository") or {}
        directory = ""
        if isinstance(repository, dict):
            directory = repository.get("directory", "")
            repository = repository.get("url", "")
        found = re.search(r"github(?:\.com[/:]|:)([\w.-]+/[\w.-]+?)(?:\.git)?(?:#.*)?$", repository) or re.fullmatch(r"([\w.-]+/[\w.-]+)", repository)
        url = body = commit = None
        how = ""
        if found:
            repository = found.group(1)
            listed = refs(repository)
            short = name.split("/")[-1]
            commit, how = commit_of(listed, [f"v{version}", version, f"{name}@{version}", f"{short}@{version}", f"{short}-v{version}"])
            if not commit and entry.get("gitHead"):
                commit, how = entry["gitHead"], "gitHead of the registry"
            if not commit and "HEAD" in listed:
                commit, how = listed["HEAD"], "default branch, no tag for the version"
            if commit:
                paths = [f"{directory.strip('/')}/{file}" for file in FILES if directory] + FILES
                url, body = from_repository(repository, commit, paths)
        if body:
            emit(name, version, url, commit, how, body)
            continue
        texts = from_tarball(name, version, document)
        for url, body in texts:
            emit(name, version, url, entry.get("gitHead", "unknown"), "npm tarball", body)
        if not texts:
            print(f"MISSING {name} {version}: no license file in {repository or 'its repository'} nor in the package")
    for name, repository, ref, paths in REPOSITORIES:
        listed = refs(repository)
        if re.fullmatch(r"[0-9a-f]{40}", ref):
            commit, how = ref, "commit named in our source or in LICENSE.md"
        elif ref == "HEAD":
            commit, how = listed.get("HEAD"), "default branch, no version is named"
        else:
            commit, how = commit_of(listed, [ref])
        url, body = from_repository(repository, commit, paths) if commit else (None, None)
        if body and paths[0].endswith((".c", ".zig")):
            body = body[:4000]
        if body:
            emit(name, ref, url, commit, how, body)
        else:
            print(f"MISSING {name}: {paths} at {ref} of {repository}")
    print(f"END {count} texts")


main()
