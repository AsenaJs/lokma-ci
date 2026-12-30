import json, subprocess, sys, tempfile, os
bun, target = sys.argv[1], sys.argv[2]
objects = {
    "response": "new Response('a')", "request": "new Request('http://a/')", "headers": "new Headers({ a: 'b' })", "url": "new URL('http://a/b?c=d')",
    "params": "new URLSearchParams('a=1')", "blob": "new Blob(['a'])", "file": "new File(['a'], 'b')", "form": "new FormData()", "signal": "new AbortController().signal",
    "controller": "new AbortController()", "encoder": "new TextEncoder()", "decoder": "new TextDecoder()", "stream": "new ReadableStream()", "writable": "new WritableStream()",
    "event": "new Event('x')", "buffer": "Buffer.from('abc')", "bunfile": "Bun.file('x')", "hasher": "new Bun.CryptoHasher('md5')", "glob": "new Bun.Glob('*')",
    "cookie": "new Bun.Cookie('a', 'b')", "cookies": "new Bun.CookieMap('a=b')", "sqlite": "new (require('bun:sqlite').Database)(':memory:')", "statement": "new (require('bun:sqlite').Database)(':memory:').query('select 1')",
    "performance": "performance", "crypto": "crypto", "subtle": "crypto.subtle", "console": "console", "process": "process", "bun": "Bun", "error": "new DOMException('a', 'AbortError')",
    "date": "new Date(0)", "string": "Object('abc')", "array": "[1, 2]", "map": "new Map()", "regexp": "/a/", "number": "Object(5)", "typed": "new Uint8Array(2)", "math": "Math", "object": "Object", "promise": "Promise.resolve()",
    "fs": "require('node:fs')", "path": "require('node:path')", "os": "require('node:os')", "util": "require('node:util')", "nodecrypto": "require('node:crypto')", "zlib": "require('node:zlib')", "events": "new (require('node:events'))()",
    "server": "Bun.serve({ port: 0, fetch: () => new Response('') })", "hash": "require('node:crypto').createHash('md5')", "readable": "new (require('node:stream').Readable)()", "rewriter": "new HTMLRewriter()", "websocket": "WebSocket.prototype", "intl": "Intl", "atomics": "Atomics", "reflect": "Reflect",
}
kinds = {
    "typeof": "let r; try { r = typeof o[k]; } catch (e) { r = 'E ' + e.name; }",
    "in": "const r = k in o;",
    "own": "let r = 0; for (let p = o; p; p = Object.getPrototypeOf(p)) r += Object.hasOwn(p, k) ? 1 : 0;",
    "descriptor": "let r = ''; for (let p = o; p; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, k); if (d) r += [typeof d.value, typeof d.get, typeof d.set, d.enumerable].join(); }",
    "default": "let r; try { const { [k]: v = 'none' } = o; r = v === 'none'; } catch (e) { r = 'E ' + e.name; }",
    "optional": "let r; try { r = o[k]?.name ?? 'none'; r = typeof r === 'string' ? r : typeof r; } catch (e) { r = 'E ' + e.name; }",
}
out = []
for name, make in objects.items():
    text = f"const o = {make}; const s = new Set(); for (let p = o; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) if (!/^_|^\\d+$/.test(k)) s.add(k); console.log(JSON.stringify([...s].sort())); process.exit(0);"
    with tempfile.TemporaryDirectory(dir="/tmp") as d:
        open(d + "/a.cjs", "w").write(text)
        r = subprocess.run([bun, d + "/a.cjs"], capture_output=True, text=True, cwd=d)
    if r.returncode or not r.stdout.startswith("["):
        print(name, r.stderr[:200], file=sys.stderr)
        continue
    members = [m[::-1] for m in json.loads(r.stdout.splitlines()[0])]
    for kind, code in kinds.items():
        out.append(f"#### mem-{name}-{kind} ; ext=cjs\nconst o = {make};\nfor (const b of {json.dumps(json.dumps(members))}.slice(2, -2).split('\", \"')) {{ const k = b.split('').reverse().join(''); {code} console.log(k, r); }}\nprocess.exit(0);\n")
open(target, "w").write("".join(out))
print(len(out))
