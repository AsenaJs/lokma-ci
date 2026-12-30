const ask = async () => [await eval('import("./beside.mjs")'), await new Function('return import("./beside.mjs")')()].map(m => m.default).join();
if (Bun.isMainThread) { const w = new Worker(import.meta.url); w.onmessage = e => { console.log("worker: " + e.data); w.terminate(); }; } else postMessage(await ask());
