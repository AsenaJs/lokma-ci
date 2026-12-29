/** As many rounds as the first argument says. In each a large `zod` schema with unions, references to itself, refinements and transformations takes in four pieces of data, two of them with faults, and the answers are written out as text. */
import { z } from "zod";
const id = z.string().regex(/^[a-z]+-\d+$/), money = z.object({ amount: z.number().int().nonnegative(), currency: z.enum(["EUR", "TRY", "USD"]) }).strict();
const place = z.object({ street: z.string().min(3), city: z.string(), zip: z.string().regex(/^\d{5}$/).optional(), country: z.string().length(2).default("TR"), at: z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]).nullable() });
const party = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("person"), name: z.string().trim().min(1), born: z.coerce.number().int().optional(), homes: z.array(place).max(3) }),
  z.object({ kind: z.literal("firm"), name: z.string(), tax: id, seat: place, people: z.array(z.lazy(() => party)).default([]) }),
]);
const filter = z.lazy(() => z.union([
  z.object({ all: z.array(filter).min(1) }).strict(), z.object({ any: z.array(filter).min(1) }).strict(), z.object({ not: filter }).strict(),
  z.object({ field: z.string(), is: z.union([z.string(), z.number(), z.boolean(), z.null()]) }).strict(), z.object({ field: z.string(), between: z.tuple([z.number(), z.number()]).refine(([a, b]) => a <= b, "turned around") }).strict(),
]));
const line = z.object({ sku: id, count: z.number().int().positive(), price: money, notes: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(), parts: z.array(z.lazy(() => line)).optional() });
const order = z.object({ id, by: party, to: party.optional(), lines: z.array(line).min(1), rule: filter, tags: z.set(z.string()).or(z.array(z.string()).transform(t => new Set(t))), state: z.enum(["new", "paid", "sent"]).catch("new") })
  .superRefine((o, more) => { const kinds = new Set(o.lines.map(l => l.price.currency)); if (kinds.size > 1) more.addIssue({ code: "custom", path: ["lines"], message: `mixed: ${[...kinds].join()}` }); })
  .transform(o => ({ ...o, total: o.lines.reduce((sum, l) => sum + l.count * l.price.amount, 0) }));
const home = { street: "Istiklal 5", city: "Istanbul", zip: "34000", at: [41, 29] }, person = { kind: "person", name: " Ada ", born: "1815", homes: [home, { ...home, at: null }] };
const firm = { kind: "firm", name: "Machines", tax: "tax-17", seat: home, people: [person, { kind: "firm", name: "Small", tax: "tax-3", seat: { ...home, country: "DE" }, people: [person] }] };
const rule = { all: [{ field: "a", is: 1 }, { any: [{ field: "b", is: "x" }, { not: { field: "c", between: [1, 5] } }, { all: [{ field: "d", is: null }] }] }] };
const goods = n => ({ sku: `sku-${n}`, count: n + 1, price: { amount: 100 * n, currency: "EUR" }, notes: { a: "one", b: ["two", "three"] }, parts: n % 2 ? [{ sku: "part-1", count: 1, price: { amount: 5, currency: "EUR" } }] : undefined });
const good = { id: "order-1", by: firm, to: person, lines: [0, 1, 2, 3, 4, 5].map(goods), rule, tags: ["x", "y"], state: "paid" };
const data = [good, { ...good, by: person, state: "lost" }, { ...good, id: "1", rule: { all: [{ field: "a", between: [5, 1] }] }, lines: [goods(1), { ...goods(2), count: -1 }] }, { ...good, by: { ...firm, people: [{ kind: "robot" }] }, lines: [goods(0), { ...goods(1), price: { amount: 1.5, currency: "XXX", more: 1 } }] }];
const said = r => r.success ? `${r.data.total} ${r.data.state} ${[...r.data.tags].join()} ${r.data.by.name} ${r.data.by.people?.length}` : r.error.issues.map(i => `${i.path.join(".")}:${i.code}:${i.message}`).join("|");
const round = () => data.map(d => said(order.safeParse(d))).join("\n");
const first = round();
for (let i = 0; i < Number(process.argv[2]); i++) if (round() !== first) throw new Error(`round ${i} gives another answer`);
console.log(first);
