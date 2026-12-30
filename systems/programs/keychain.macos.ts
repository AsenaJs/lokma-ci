import { secrets } from "bun";
const one = { service: "lokma-try", name: "a" };
await secrets.set({ ...one, value: "zür", allowUnrestrictedAccess: true });
console.log(await secrets.get(one), await secrets.delete(one), await secrets.get(one));
