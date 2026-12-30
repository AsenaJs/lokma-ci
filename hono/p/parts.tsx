/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import { css, Style } from "hono/css";
import { jsxRenderer } from "hono/jsx-renderer";
import { escapeToBuffer } from "hono/utils/html";
const title = css`color: teal; font-size: 2rem;`;
const Row = ({ n }: any) => <tr class={n % 2 ? "odd" : "even"}><td>{n}</td><td>{`Item <${n}>`}</td><td><a href={`/items/${n}`}>open</a></td></tr>;
const app = new Hono(); app.get("/x", c => c.html("<p>x</p>"));
const r = new Hono(); r.use(jsxRenderer(({ children }) => <html><body>{children}</body></html>)); r.get("/x", c => c.render(<p>x</p>));
const rows = () => Array.from({ length: 30 }, (_, i) => <Row n={i} />);
const parts: Record<string, () => any> = {
  "make 30 rows": rows, "rows to text": () => (<table>{rows()}</table>).toString(), "one row to text": () => (<Row n={1} />).toString(), "plain element": () => (<td>x</td>).toString(), "element with class": () => (<td class="a">x</td>).toString(),
  "css + Style": () => (<><Style /><h1 class={title}>x</h1></>).toString(), "css template": () => css`color: teal; font-size: 2rem;`,
  "escape": () => { const b: any = [""]; escapeToBuffer("Item <3>", b); return b; }, "request html": () => app.request("/x"), "request render": () => r.request("/x"),
};
for (const [name, f] of Object.entries(parts)) { for (let i = 0; i < 1500; i++) await f(); let best = 1e9; for (let k = 0; k < 7; k++) { const n = 400, b = performance.now(); for (let i = 0; i < n; i++) await f(); best = Math.min(best, (performance.now() - b) / n * 1000); } console.log(name.padEnd(22), best.toFixed(2), "us"); }
