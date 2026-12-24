import { readFileSync } from "node:fs";

const lock = readFileSync("bun.lock", "utf8");
const wanted = {
  "@asenajs/asena@0.13.2": "sha512-E2aCWVZwV9enO5wGbH8ETJvaR/eiPdPuiARZjOIib+Tb/e3UHJvmspJpEPXJLLEkJd77Y08j/n2su96gV78aXA==",
  "@asenajs/ergenecore@5.2.1": "sha512-GEhQLRXFd7nqpn59emLTFowgEcGhfXgxxgmwKtnW2Il4NUubqGCagDVr+maMsqfcp3zz2zg4MWKmEOeV0J8tUw==",
  "reflect-metadata@0.2.2": "sha512-urBwgfrvVP/eAyXx4hluJivBKzuEbSQs9rKWCrCkbSxNv8mxPcUZKeuoF3Uy4mJl3Lwprp6yy5/39VWigZ4K6Q==",
  "zod@4.6.7": "sha512-g8W2D2kU6a8untc053fX1uVBKzM7yqAxW/3zwk83+6RyF2+SKOuV+c0wBDhUwzV1PaGapmZH+rmcUzPf+3CGwg==",
};
const other = Object.entries(wanted).filter(([name, hash]) => !lock.includes(`"${name}"`) || !lock.includes(hash));
if (other.length) console.log("not the packages that are meant:", other.map(([name]) => name).join(" "));
