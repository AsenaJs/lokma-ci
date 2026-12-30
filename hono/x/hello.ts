import { Hono } from "hono";
const app = new Hono();
app.get("/", c => c.text("Hello Hono!"));
export default { port: Number(process.env.PORT), hostname: "127.0.0.1", fetch: app.fetch };
