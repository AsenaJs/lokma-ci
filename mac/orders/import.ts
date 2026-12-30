const all = await Promise.all([import("./a"), import("./b"), import("./a"), import("node:path"), import("./c.json"), import("bun")]);
console.log(all[0] === all[2], all[0].x, all[1].x, typeof all[3].join, all[4].default, typeof all[5].serve);
