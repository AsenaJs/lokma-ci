/** A stop while a text grows at both ends (patch 0126), and what the older states cost. Every loop has an end of its own, the text stays below 1 MB. */
const { Worker, isMainThread, workerData, parentPort } = require("node:worker_threads"), vm = require("node:vm");
const codes = { ends: "for (let i = 0; i < 3e6; i++) { s = 'a' + s + 'b'; if (s.length > 1e6) s = ''; }", template: "for (let i = 0; i < 3e6; i++) { s = `<${s}>`; if (s.length > 1e6) s = ''; }", long: "for (let i = 0; i < 2e6; i++) { s = p + s + p; if (s.length > 1e6) s = ''; }", concat: "for (let i = 0; i < 3e6; i++) { s = 'a'.concat(s, 'b'); if (s.length > 1e6) s = ''; }" };
if (!isMainThread) { parentPort.postMessage("begins"); new Function(`let s = '', p = 'm'.repeat(600); ${codes[workerData]}`)(); parentPort.postMessage("ends"); }
else (async () => {
  if (process.argv[2] !== "states") for (const [name, code] of Object.entries(codes)) {
    const c = vm.createContext({}); vm.runInContext("var s = '', p = 'm'.repeat(600)", c);
    for (let i = 0; i < 3; i++) { const t = performance.now(); let e = "ended"; try { vm.runInContext(code, c, { timeout: 15 }); } catch (x) { e = x.code; } const ms = performance.now() - t; const right = vm.runInContext("s.length % 2 === 0 && [...s.slice(0, 50)].length <= 50 && ('a' + s + 'b').length === s.length + 2", c); console.log(name, e, ms < 200, right); console.error(name, Math.round(ms), "ms"); }
    await new Promise(done => { const w = new Worker(__filename, { workerData: name }), seen = []; let t; w.on("message", m => { seen.push(m); setTimeout(() => { t = performance.now(); w.terminate(); }, 10); }); w.on("exit", () => { const ms = performance.now() - t; console.error("worker", name, Math.round(ms), "ms"); console.log("worker", name, seen.join(), ms < 300); done(); }); });
  }
  if (process.argv[2] !== "states") return;
  const start = process.memoryUsage().heapUsed, kept = []; let s = ""; for (let i = 0; i < 8000; i++) { s = "a" + s + "b"; if (i % 4 === 0) kept.push(s); }
  console.error("2,000 older states of a text of 16,000:", ((process.memoryUsage().heapUsed - start) / 1048576).toFixed(1), "MB, peak", (process.resourceUsage().maxRSS / 1024).toFixed(0)); let right = true; for (let i = 0; i < kept.length; i += 97) right &&= kept[i] === "a".repeat(i * 4 + 1) + "b".repeat(i * 4 + 1); console.log("older states", right);
})();
