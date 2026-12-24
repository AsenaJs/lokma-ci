import sum, { Color, Small, Tools, type OnlyType } from "@deep/numbers";
import { Shape, Square } from "shapes";
import data from "./data.json";
import old from "./old.cts";

type Child = string | number;
const Fragment = "fragment";
function element(tag: string | ((props: any) => string), props: Record<string, unknown> | null, ...children: Child[]): string {
  if (typeof tag === "function") return tag({ ...props, children });
  const text = Object.entries(props ?? {}).map(([key, value]) => ` ${key}="${value}"`).join("");
  return `<${tag}${text}>${children.join("")}</${tag}>`;
}
const Card = ({ title, children }: { title: string; children?: Child[] }) => <section class="card"><h1>{title}</h1>{...(children ?? [])}</section>;

const seen: string[] = [];
const metadata = new Map<string, unknown>();
(Reflect as any).metadata = (key: string, value: any) => (target: object, name?: string) => {
  metadata.set(`${name ?? "class"} ${key}`, Array.isArray(value) ? value.map((v) => v?.name) : value?.name);
};
const mark = (what: string) => (target: any, name?: string, at?: PropertyDescriptor | number) => {
  seen.push(`${what} ${typeof target} ${name} ${typeof at}`);
};

@mark("class")
class Service {
  @mark("field") count: number = 1;
  constructor(private readonly shape: Square) {}
  @mark("method") greet(@mark("parameter") who: string, when?: Date): Promise<string> {
    return Promise.resolve(`${who} ${this.shape.area()}`);
  }
}

const value = { a: 1 } satisfies OnlyType;
const square = new Square("square", 3);
console.log(sum(1, 2, 3), Small.Two, Color.Blue, Color[5], Color.Name, Tools.twice(21), value!.a as number);
console.log(square instanceof Shape, square.area(), square.secret, `${square}`, "later" in square);
console.log(<Card title="Hi"><b id={1}>x</b><>{2}</></Card>);
console.log(data.from, data.list.length, old.base);
console.log(await new Service(square).greet("Ada"));
console.log(seen.join("\n"));
console.log([...metadata].map(([key, of]) => `${key}: ${of}`).sort().join("\n"));
console.log((await import("./src/deep/numbers")).default(4, 5), import.meta.main, import.meta.path.endsWith("main.tsx"));
