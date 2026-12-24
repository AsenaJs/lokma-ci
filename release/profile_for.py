"""A profile that was recorded on one system, for the build of another one.

The build gives every crate a hash that names the system, and rustc writes it into every symbol. Without a change no Rust
function of another system finds its counts.

  profile_for.py crates <rust-target/units> <rustc>             the crates of a build and their hashes, as JSON
  profile_for.py rename <llvm-profdata> <profile> <from> <to> <out>   <from> and <to> are such JSON files
"""

import glob
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"


def number(text):
    """A base-62 number of the mangling: empty is 0, everything else one more than it says."""
    if not text:
        return 0
    value = 0
    for digit in text:
        value = value * 62 + DIGITS.index(digit)
    return value + 1


def written(value):
    if value == 0:
        return ""
    value -= 1
    digits = ""
    while True:
        digits = DIGITS[value % 62] + digits
        value //= 62
        if value == 0:
            return digits


def key_of(unit):
    """What says that two units of two systems are the same crate."""
    words = unit["args"]
    source = next(word for word in words if word.endswith(".rs"))
    features = sorted(words[at + 1] for at, word in enumerate(words) if word == "--cfg" and words[at + 1].startswith("feature="))
    return " ".join([unit["crateName"], "/".join(source.split("/")[-4:]), *features])


def crates(folder, rustc):
    newest = {}
    for path in sorted(glob.glob(os.path.join(folder, "*.json")), key=os.path.getmtime):
        with open(path) as file:
            unit = json.load(file)
        if unit.get("kind") == "lib" and "--target" in unit["args"]:
            newest[key_of(unit)] = unit

    def hash_of(item):
        key, unit = item
        metadata = next(word for word in unit["args"] if word.startswith("metadata="))
        with tempfile.TemporaryDirectory() as work:
            source, out = os.path.join(work, "empty.rs"), os.path.join(work, "empty.ll")
            with open(source, "w") as file:
                file.write("pub fn a() {}\n")
            name = unit["crateName"]
            command = [rustc, "--crate-name", name, "-C", metadata, "-C", "symbol-mangling-version=v0", "--crate-type", "lib"]
            subprocess.run([*command, "--emit=llvm-ir", "-C", "codegen-units=1", "-o", out, source], check=True)
            with open(out) as file:
                text = file.read()
        symbol = re.search(r"Cs([0-9A-Za-z]*)_\d+_?" + name, text).group(1)
        unit_hash = re.search(re.escape(name) + r"\.([0-9a-f]+)-cgu", text).group(1)
        return key, {"name": name, "symbol": symbol, "unit": unit_hash}

    with ThreadPoolExecutor(os.cpu_count()) as pool:
        return dict(pool.map(hash_of, newest.items()))


TOKEN = re.compile(r"(B)([0-9A-Za-z]*)_|(s)([0-9A-Za-z]*)_|([LG])([0-9A-Za-z]*)_|(K?)([a-rtv-z]n?[0-9a-f]+_)|(N)([A-Za-z])|(u?)([1-9]\d*|0)(_?)|(.)")


def renamed(symbol, hashes):
    """`symbol` with the hashes of other crates. What it repeats is named by its place, which moves with their lengths."""
    begin = 2
    places = {}
    out = []
    length = 0
    at = begin
    crate_next = False
    while at < len(symbol):
        places[at - begin] = length
        if symbol[at] == ".":
            out.append(symbol[at:])
            break
        match = TOKEN.match(symbol, at)
        text = match.group(0)
        at = match.end()
        if match.group(1):
            text = f"B{written(places[number(match.group(2))])}_"
        elif match.group(3) and crate_next:
            text = f"s{hashes.get(match.group(4), match.group(4))}_"
        elif match.group(7):
            places[at - len(match.group(8)) - begin] = length + 1
        elif match.group(12):
            end = at + int(match.group(12))
            text += symbol[at:end]
            at = end
        crate_next = match.group(0) == "C"
        out.append(text)
        length += len(text)
    return symbol[:begin] + "".join(out)


def rename(profdata, profile, before, after, out):
    with open(before) as file:
        old = json.load(file)
    with open(after) as file:
        new = json.load(file)
    shared = [key for key in old if key in new]
    symbols = {old[key]["symbol"]: new[key]["symbol"] for key in shared}
    units = {f'{old[key]["name"]}.{old[key]["unit"]}-cgu': f'{new[key]["name"]}.{new[key]["unit"]}-cgu' for key in shared}
    unit = re.compile(r"[A-Za-z_]\w*\.[0-9a-f]+-cgu")
    seen = changed = failed = 0
    with tempfile.TemporaryDirectory(dir=os.path.dirname(os.path.abspath(out))) as work:
        text, result = os.path.join(work, "in.proftext"), os.path.join(work, "out.proftext")
        subprocess.run([profdata, "merge", "--text", "-o", text, profile], check=True)
        with open(text) as source, open(result, "w") as target:
            for line in source:
                if "_R" not in line and "-cgu" not in line:
                    target.write(line)
                    continue
                seen += 1
                name = unit.sub(lambda match: units.get(match.group(0), match.group(0)), line.rstrip("\n"))
                where = name.rfind(";_R") + 1 if ";_R" in name else 0
                if name.startswith("_R", where):
                    try:
                        name = name[:where] + renamed(name[where:], symbols)
                    except (KeyError, ValueError, AttributeError):
                        failed += 1
                changed += name != line.rstrip("\n")
                target.write(name + "\n")
        subprocess.run([profdata, "merge", "-o", out, result], check=True)
    print(f"{len(shared)} of {len(old)} crates are in both builds; {seen} names of Rust, {changed} renamed, {failed} not understood")


if __name__ == "__main__":
    if sys.argv[1:2] == ["crates"] and len(sys.argv) == 4:
        json.dump(crates(*sys.argv[2:]), sys.stdout, indent=1)
    elif sys.argv[1:2] == ["rename"] and len(sys.argv) == 7:
        rename(*sys.argv[2:])
    else:
        sys.exit(__doc__)
