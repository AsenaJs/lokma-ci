enum Mark {
  End = "!",
}
export function greet(name: string): string {
  return `hello ${name}${Mark.End}`;
}
export function neverUsed() {
  console.log("THIS TEXT MUST NOT BE IN THE BUNDLE");
}
