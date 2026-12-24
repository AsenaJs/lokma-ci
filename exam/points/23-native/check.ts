import { readFileSync } from "node:fs";

const lock = readFileSync("bun.lock", "utf8");
const wanted = {
  "rollup@4.4.1": "sha512-idZzrUpWSblPJX66i+GzrpjKE3vbYrlWirUHteoAbjKReZwa0cohAErOYA5efoMmNCdvG9yrJS+w9Kl6csaH4w==",
  "@rollup/rollup-linux-x64-gnu@4.4.1": "sha512-mHIlRLX+hx+30cD6c4BaBOsSqdnCE4ok7/KDvjHYAHoSuveoMMxIisZFvcLhUnyZcPBXDGZTuBoalcuh43UfQQ==",
  "@rollup/rollup-linux-arm64-gnu@4.4.1": "sha512-phLb1fN3rq2o1j1v+nKxXUTSJnAhzhU0hLrl7Qzb0fLpwkGMHDem+o6d+ZI8+/BlTXfMU4kVWGvy6g9k/B8L6Q==",
  "@rollup/rollup-darwin-arm64@4.4.1": "sha512-nz0AiGrrXyaWpsmBXUGOBiRDU0wyfSXbFuF98pPvIO8O6auQsPG6riWsfQqmCCC5FNd8zKQ4JhgugRNAkBJ8mQ==",
};
console.log("rollup is the one that is meant:", Object.entries(wanted).every(([name, hash]) => lock.includes(`"${name}"`) && lock.includes(hash)));
