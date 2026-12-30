import { createElement, Suspense, useId, useState } from "react";
import { renderToReadableStream, renderToString } from "react-dom/server";
const Text = ({ n }: { n: number }) => {
  const [value] = useState(n);
  return createElement("p", { id: useId(), style: { color: "red" } }, value, " & <b>");
};
const Late = async () => {
  await Bun.sleep(5);
  return createElement("i", null, "late");
};
console.log(renderToString(createElement(Text, { n: 1 })));
const page = () =>
  createElement("html", null, createElement("body", null, createElement(Text, { n: 2 }), createElement(Suspense, { fallback: "wait" }, createElement(Late as any))));
const server = Bun.serve({ port: 0, fetch: async () => new Response(await renderToReadableStream(page()), { headers: { "content-type": "text/html" } }) });
const text = await (await fetch(server.url)).text();
console.log(text.includes("late"), text.includes("wait"), text.length > 100);
await server.stop(true);
