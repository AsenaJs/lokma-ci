const worker = new Worker(URL.createObjectURL(new Blob(["postMessage('runs'); setTimeout(() => { const o = {}; o.then = Array.prototype.forEach.bind([o]); Promise.resolve(o); Promise.resolve(o); }, 1);"])));
await new Promise(done => (worker.onmessage = done)); await new Promise(done => setTimeout(done, 30));
const closed = new Promise(done => worker.addEventListener("close", () => done("closed"))); worker.terminate();
console.log(await Promise.race([closed, new Promise(done => setTimeout(done, 1500, "NOT CLOSED"))])); process.exit(0);
