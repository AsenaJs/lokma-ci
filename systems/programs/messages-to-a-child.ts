if (process.send) {
  process.on("message", message => {
    process.send!({ got: message });
    process.disconnect!();
  });
} else {
  let told: unknown;
  const child = Bun.spawn([process.execPath, ...(process.execPath.endsWith("bun") ? [import.meta.path] : [])], { ipc: message => void (told = message) });
  child.send({ a: [1, "x"] });
  const code = await child.exited;
  console.log(told, code);
}
