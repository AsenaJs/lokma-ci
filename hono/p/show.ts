export const lines: string[] = [];
export async function show(label: string, answer: Response | Promise<Response>) {
  let text: string;
  try {
    const res = await answer;
    const headers = [...res.headers].map(([k, v]) => `${k}: ${v}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    let body = new TextDecoder().decode(bytes);
    if (body.includes("\ufffd") || /gzip|deflate|br/.test(res.headers.get("content-encoding") ?? "")) body = `<${bytes.length} bytes>`;
    text = `${res.status} ${res.statusText} | ${headers.join(" ; ")} | ${body}`;
  } catch (e: any) {
    text = `THROWN ${e?.name}: ${e?.message}`;
  }
  lines.push(`${label} => ${text}`);
}
export function say(label: string, value: unknown) {
  lines.push(`${label} => ${typeof value === "string" ? value : JSON.stringify(value)}`);
}
export async function run(name: string, once: () => Promise<void>) {
  const times = Number(process.env.TIMES ?? 1);
  let first = "";
  for (let i = 0; i < times; i++) {
    lines.length = 0;
    await once();
    const all = lines.join("\n").replace(/((?:H|E):|data-hono-target="E:|getElementById\('[EH]:|\$RC|id="[EH]:)\d+/g, "$1N");
    if (i === 0) first = all;
    else if (all !== first) {
      const a = first.split("\n"), b = all.split("\n");
      const at = a.findIndex((l, j) => l !== b[j]);
      console.log(`${name}: CHANGED in round ${i}\n  first ${a[at]}\n  later ${b[at]}`);
      break;
    }
  }
  console.log(first);
}
