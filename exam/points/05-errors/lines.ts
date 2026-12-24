interface Nothing {
  here: number;
}

type AlsoNothing = Nothing | undefined;

function inner(): never {
  throw new TypeError("a message", { cause: new Error("the cause") });
}

try {
  inner();
} catch (error) {
  const e = error as Error;
  console.log(e.name, e.message, (e.cause as Error).message, e instanceof TypeError);
  console.log(e.stack!.split("\n").slice(0, 2).map((line) => line.trim().replace(/\(.*\//, "(")).join(" | "));
}
process.on("exit", (code) => console.log("exit", code));
process.on("uncaughtException", (error) => console.log("caught", error.message));
queueMicrotask(() => {
  throw new Error("late");
});
