/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import { jsxRenderer } from "hono/jsx-renderer";
import { css, Style } from "hono/css";
import type { FC } from "hono/jsx";
const app = new Hono();
const title = css`color: teal; font-size: 2rem;`;
const Row: FC<{ n: number }> = ({ n }) => <tr class={n % 2 ? "odd" : "even"}><td>{n}</td><td>{`Item <${n}>`}</td><td><a href={`/items/${n}`}>open</a></td></tr>;
const Slow: FC = async () => { await Bun.sleep(1); return <p>later</p>; };
app.use(jsxRenderer(({ children }) => <html lang="en"><head><title>Page</title><Style /></head><body>{children}</body></html>));
app.get("/", c => c.render(<main><h1 class={title}>Items</h1><table>{Array.from({ length: 30 }, (_, i) => <Row n={i} />)}</table></main>));
app.get("/async", c => c.render(<Slow />));
export default { port: Number(process.env.PORT), hostname: "127.0.0.1", fetch: app.fetch };
