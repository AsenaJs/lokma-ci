"""usage: signatures.py <folder> <how many> <seed> [structs]: writes take.c (functions with random signatures that note what they get), give.c (calls each with known values) and main.c. Each half is compiled by clang and by TinyCC in turns."""
import platform, random, struct, sys

folder, count, seed = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
rng = random.Random(seed)
TYPES = {"int8_t": ("i", 8), "uint8_t": ("u", 8), "int16_t": ("i", 16), "uint16_t": ("u", 16), "int32_t": ("i", 32), "uint32_t": ("u", 32), "int64_t": ("i", 64), "uint64_t": ("u", 64), "float": ("f", 32), "double": ("f", 64), "_Bool": ("b", 1), "void *": ("u", 64)}
STRUCTS = {"struct f3": ["float"] * 3, "struct f1": ["float"], "struct d2": ["double"] * 2, "struct c3": ["int8_t"] * 3, "struct i2": ["int32_t"] * 2, "struct l2": ["int64_t"] * 2, "struct l3": ["int64_t"] * 3}
structs = "structs" in sys.argv
olds = "old" in sys.argv
BEFORE = {"int32_t": ["int8_t", "uint8_t", "int16_t", "uint16_t", "_Bool", "int32_t"], "double": ["float", "double"], "int64_t": ["int64_t"], "void *": ["void *"]}
PROMOTED = ["int32_t", "uint32_t", "int64_t", "uint64_t", "double", "void *"]


def value(t):
    if t in STRUCTS:
        fields = [value(f) for f in STRUCTS[t]]
        return f"({t}){{ {', '.join(x for x, _ in fields)} }}", [v for _, v in fields]
    kind, bits = TYPES[t]
    if kind == "f":
        x = rng.randint(-4000, 4000) / 8
        return repr(x) + ("f" if bits == 32 else ""), struct.unpack("<Q", struct.pack("<d", x))[0]
    if kind == "b":
        x = rng.randint(0, 1)
        return str(x), x
    x = rng.getrandbits(bits) if kind == "u" else rng.getrandbits(bits) - (1 << bits - 1)
    text = f"({t}){'(uintptr_t)' if t == 'void *' else ''}{x & (1 << 64) - 1}ull"
    return text, x & (1 << 64) - 1


head = "typedef signed char int8_t; typedef unsigned char uint8_t; typedef short int16_t; typedef unsigned short uint16_t; typedef int int32_t; typedef unsigned int uint32_t; typedef long long int64_t; typedef unsigned long long uint64_t; typedef unsigned long uintptr_t;\n#include <stdarg.h>\nextern uint64_t got[128]; extern int got_count; extern void check(int number, int count, const uint64_t *want);\nstatic uint64_t bits(double x) { union { double d; uint64_t u; } both; both.d = x; return both.u; }\n"
head += "".join(f"{name} {{ {' '.join(f'{t} m{i};' for i, t in enumerate(fields))} }};\n" for name, fields in STRUCTS.items())
flat = lambda v: [n for x in v for n in (x if isinstance(x, list) else [x])]
note = lambda t, x: " ".join(note(f, f"{x}.m{i}") for i, f in enumerate(STRUCTS[t])) if t in STRUCTS else f"got[got_count++] = {'bits(' + x + ')' if TYPES[t][0] == 'f' else '(uint64_t)' + ('(uintptr_t)' if t == 'void *' else '(int64_t)' if TYPES[t][0] == 'i' else '') + x};"
take, give, declare = [], [], []
for n in range(count):
    fixed = [rng.choice(list(TYPES)) for _ in range(rng.randint(1, 22))]
    small = rng.random() < 0.3
    if small:
        fixed = [rng.choice(["int8_t", "_Bool", "int16_t", "float", "int32_t"]) for _ in fixed]
    more = [rng.choice(PROMOTED) for _ in range(rng.randint(1, 8))] if platform.machine() != "x86_64" and rng.random() < 0.25 else []
    if structs:
        fixed = [rng.choice(list(STRUCTS)) if rng.random() < 0.3 else t for t in fixed]
    if olds:
        fixed, more = [rng.choice(["int32_t", "int32_t", "double", "int64_t", "void *"]) for _ in range(rng.randint(1, 22))], []
    kr = olds and rng.random() < 0.6
    passed = fixed
    if kr:
        passed, fixed = fixed, [rng.choice(BEFORE[t]) for t in fixed]
    names = ", ".join(f"a{i}" if kr else f"{t} a{i}" for i, t in enumerate(fixed))
    result = rng.choice(list(TYPES))
    body = "got_count = 0; " + " ".join(note(t, f"a{i}") for i, t in enumerate(fixed))
    if more:
        body += f" va_list l; va_start(l, a{len(fixed) - 1}); " + " ".join(f"{{ {t} x = va_arg(l, {t}); {note(t, 'x')} }}" for t in more) + " va_end(l);"
    text, back = value(result)
    signature = f"{result} take_{n}({names}{', ...' if more else ''})"
    declare.append(f"{result} take_{n}();" if olds else signature + ";")
    take.append(f"{signature} {' '.join(f'{t} a{i};' for i, t in enumerate(fixed)) if kr else ''} {{ {body} return {text}; }}")
    if kr:
        values = [value(t) for t in fixed]
        given = [rng.choice(both) for both in zip(fixed, passed)]
    else:
        given = [rng.choice(BEFORE[t]) for t in fixed] if olds else fixed + more
        values = [value(t) for t in given]
    wanted = flat([v for _, v in values])
    want = ", ".join(f"{v}ull" for v in wanted)
    give.append(f"{{ static const uint64_t want[] = {{ {want}, {back}ull }}; {' '.join(f'{t} v{i} = {x};' for i, (t, (x, _)) in enumerate(zip(given, values))) if olds else ''} {result} r = take_{n}({', '.join(f'v{i}' if olds else x for i, (x, _) in enumerate(values))}); {note(result, 'r')} check({n}, {len(wanted) + 1}, want); }}")
open(f"{folder}/take.c", "w").write(head + "\n".join(take) + "\n")
calls = [f"static void give_{i}(void) {{\n" + "\n".join(give[i:i + 20]) + "\n}" for i in range(0, count, 20)]
open(f"{folder}/give.c", "w").write(head + "\n".join(declare + calls) + "\nvoid give(void) { " + " ".join(f"give_{i}();" for i in range(0, count, 20)) + " }\n")
slots = [f"#define take_{n} (*(__typeof__(&real_{n}))slots[{n}])" for n in range(count)]
real = [line.replace(f" take_{n}(", f" real_{n}(", 1) for n, line in enumerate(declare)]
open(f"{folder}/give_slots.c", "w").write(head + f"void *slots[{count}];\n" + "\n".join(real + slots + calls) + "\nvoid give(void) { " + " ".join(f"give_{i}();" for i in range(0, count, 20)) + " }\n")
open(f"{folder}/slots.h", "w").write(f"#define SLOTS {count}\nextern void *slots[];\n")
open(f"{folder}/take_names.h", "w").write("\n".join(f"extern void take_{n}(void);" for n in range(count)) + "\nstatic void add_takes(TCCState *s)\n{\n" + "\n".join(f'tcc_add_symbol(s, "take_{n}", take_{n});' for n in range(count)) + "\n}\n")
