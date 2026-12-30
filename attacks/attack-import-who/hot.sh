# usage: hot.sh <program>   three saves of a module under --hot, then every function made from text by the old versions imports
d=/tmp/speed/attack-who/hot; rm -rf $d; mkdir -p $d/app $d/start; cd $d/start; echo 'export default "beside start";' > beside.mjs; echo 'export default "beside app";' > ../app/beside.mjs
cat > ../app/main.mjs <<'M'
import fs from "node:fs"; const n = 1, kept = (globalThis.kept ??= []), code = 'import("./beside.mjs")';
kept.push([n, "Function", Function("return " + code)], [n, "arrow", (0, eval)("() => " + code)], [n, "eval later", () => (0, eval)(code)], [n, "nested", Function("return eval(" + JSON.stringify(code) + ")")], [n, "maker", Function("return Function(" + JSON.stringify("return " + code) + ")")]);
if (n < 4) setTimeout(() => fs.writeFileSync(import.meta.filename, fs.readFileSync(import.meta.filename, "utf8").replace("const n = " + n, "const n = " + (n + 1))), 150);
else { for (let i = 0; i < 3; i++) { Bun.gc(true); await 1; } for (const [v, k, f] of kept) { let r; try { r = await f(); if (typeof r === "function") r = await r(); r = r.default; } catch (e) { r = "! " + e.name + " " + e.message; } console.log(v, k, r); } console.log("hot done"); process.exit(0); }
M
"$@" --hot ../app/main.mjs; cd /; rm -rf $d
