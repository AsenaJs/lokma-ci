const nested = depth => {
  const outer = [];
  let inner = outer;
  for (let at = 0; at < depth; at++) inner = inner[0] = [];
  return outer;
};
const kinds = { String: a => String(a), "JSON.stringify": a => JSON.stringify(a), flat: a => a.flat(Infinity) };
const [kind, ...depths] = process.argv.slice(2);
for (const depth of depths.map(Number)) {
  const a = nested(depth);
  const start = performance.now();
  let end;
  try {
    end = "ok " + String(kinds[kind](a)).length;
  } catch (error) {
    end = error.name;
  }
  console.log(`${kind} depth ${depth}: ${end} after ${Math.round(performance.now() - start)} ms, ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
}
