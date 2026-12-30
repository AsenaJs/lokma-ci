/** A registry that watches itself, or is watched by one that it holds. As long as somebody holds the registry its entries stay, and with them what they hold. Each line: is the held value still there, was anything reported, and after the registry is let go: is it dead. */
const tick = () => new Promise(done => setTimeout(done, 0)), clean = async () => { for (let i = 0; i < 5; i++) { globalThis.Bun?.gc(true); await tick(); } }, told = [];
const forms = {
  "itself, own token": r => r.register(r, r.held, r), "itself, no token": r => r.register(r, r.held), "itself, token of another": r => { r.other = {}; r.register(r, r.held, r.other); }, "itself, a token that dies": r => r.register(r, r.held, {}),
  "itself twice": r => { r.register(r, r.held, r); r.register(r, { more: 1 }, r); }, "another, the registry as token": r => { r.target = {}; r.register(r.target, r.held, r); }, "itself and an object that dies": r => { r.register(r, r.held, r); r.register({}, 5, r); }, "two that watch each other": r => { r.second = new FinalizationRegistry(n => told.push(n)); r.second.first = r; r.second.register(r, 6, r); r.register(r.second, r.held, r); },
  "in its own ring": r => { r.me = r; r.register(r, r.held, r); }, "held by its own held value": r => { r.held.registry = r; r.register(r, r.held, r); },
};
for (const [kind, make] of Object.entries({ symbol: () => Symbol("held"), object: () => ({ held: 1 }) })) for (const [name, form] of Object.entries(forms)) {
  told.length = 0; let registry = new FinalizationRegistry(n => told.push(n)); const [value, self] = (() => { const inner = make(); registry.held = { inner }; form(registry); delete registry.held; return [new WeakRef(inner), new WeakRef(registry)]; })();
  await clean(); const there = value.deref() !== undefined, said = told.length; await tick(); const found = name.includes("own token") ? registry.unregister(registry) : "-"; await tick(); registry = null; await clean(); await clean();
  console.log(`${kind}, ${name}: held value ${there ? "there" : "GONE"}, ${said} reported, unregister ${found}, afterwards the registry ${self.deref() ? "there" : "dead"}, the value ${value.deref() ? "there" : "dead"}, ${told.length} reported`);
}
console.log("the last line");
