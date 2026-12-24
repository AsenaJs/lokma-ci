import { readFileSync } from "node:fs";

const lock = readFileSync("bun.lock", "utf8");
const wanted = "sha512-6FlzubTLZG3J2a/NVCAleEhjzq5oxgHyaCU9yYXvcLsvoVaHJq/s5xXI6/XXP6tz7R9xAOtHnSO/tXtF3WRTlA==";
console.log("ms is the one that is meant:", lock.includes(`"ms@2.1.3"`) && lock.includes(wanted));
