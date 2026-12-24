type Unused = string;

const f = (): void => {
  throw new Error("thrown on purpose");
};
f();
