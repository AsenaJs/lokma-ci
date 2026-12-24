import { appendFileSync } from "node:fs";

const lokma = process.env.LOKMA!;
const middle = (all: number[]) => all.sort((a, b) => a - b)[all.length >> 1];
const note = (name: string, value: string) => appendFileSync(process.env.NUMBERS!, `${process.env.MODE}\t${name}\t${value}\n`);
const run = async (file: string) => {
  const before = Bun.nanoseconds();
  const child = Bun.spawn([lokma, file], { stdout: "pipe", stderr: "inherit" });
  const text = await child.stdout.text();
  await child.exited;
  return { ms: (Bun.nanoseconds() - before) / 1e6, bytes: child.resourceUsage()!.maxRSS, text: text.trim(), code: child.exitCode };
};

const starts = [];
for (let i = 0; i < 21; i++) starts.push(await run("hello.js"));
note("start and end of hello, ms (middle of 21)", middle(starts.map(({ ms }) => ms)).toFixed(1));
note("most memory of hello, MiB", (middle(starts.map(({ bytes }) => bytes)) / 1048576).toFixed(1));
const server = await run("server.ts");
note("most memory of a server after 5,000 requests to itself, MiB", (server.bytes / 1048576).toFixed(1));
note("5,000 requests of a server to itself, ms", server.text);
const loop = await run("loop.js");
note("a loop over 20 million numbers, ms", loop.text);
console.log(starts.every(({ text, code }) => text === "hello" && code === 0), server.code, loop.code, Number(server.text) > 0, Number(loop.text) > 0);
