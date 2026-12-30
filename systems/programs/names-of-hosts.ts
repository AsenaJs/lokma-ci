import { lookup } from "node:dns/promises";
const one = await lookup("localhost", { family: 4 });
const all = await Bun.dns.lookup("localhost", { family: 4 });
console.log(one.address, one.family, all.some(found => found.address === "127.0.0.1"));
console.log(await lookup("nowhere.invalid").then(() => "found", error => error.code));
console.log(await fetch("http://localhost:1/").then(() => "answered", error => error.code));
