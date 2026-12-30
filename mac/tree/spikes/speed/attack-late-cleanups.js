/** Reports of a `FinalizationRegistry` that come up while jobs run are put off to the next drain. Does that drain come when nothing else is waiting? `script.js <case>`, or all cases in turn. Prints for each whether the second report came, and after how many events that queued no job. Every case ends after 400 ms. */
const sleep = ms => new Promise(done => setTimeout(done, ms));
const cases = {
  timers: go => { const t = setInterval(go, 5); return () => clearInterval(t); },
  immediates: go => { let on = true; const next = () => { go(); if (on) setImmediate(next); }; setImmediate(next); return () => { on = false; }; },
  "a server": go => { const s = Bun.serve({ port: 0, fetch: () => { go(); return new Response("x"); } }); const c = new Worker(`data:text/javascript,setInterval(() => fetch("${s.url}").then(r => r.text()).catch(() => {}), 10)`); return () => { c.terminate(); s.stop(true); }; },
  messages: go => { const { port1, port2 } = new MessageChannel(); let on = true; port1.onmessage = () => { go(); if (on) port2.postMessage(1); }; port2.postMessage(1); return () => { on = false; port1.close(); }; },
};
const only = process.argv[2];
for (const [name, start] of Object.entries(cases)) {
  if (only && only !== name) continue;
  let events = 0, told = [];
  const said = await new Promise(done => {
    const registry = new FinalizationRegistry(n => { told.push(n + " after " + (events ? "events" : "no event")); if (n === 1) born(2); if (n === 2) finish("came"); }), born = n => { let o = { n }; registry.register(o, n); o = null; };
    const stop = start(() => { events++; }), end = setTimeout(() => finish("NEVER CAME"), 400); let over = false;
    const finish = what => { if (over) return; over = true; clearTimeout(end); stop(); done(what + (what === "came" ? "" : " in " + (events > 5 ? "many" : events) + " events")); };
    queueMicrotask(() => { born(1); globalThis.Bun?.gc(true); });
  });
  console.log(name + ": the second report " + said + "; " + told.join(", ").replace(/ after (events|no event)/g, "")); await sleep(5);
}
console.log("the last line");
