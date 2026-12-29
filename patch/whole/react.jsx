/// Renders a page with a table and a form on the server, as many times as the first argument says.
import { createElement as h, useMemo, useState } from "react";
import { renderToString } from "react-dom/server";
const Cell = ({ value, strong }) => h("td", { className: strong ? "cell strong" : "cell", title: value }, value);
const Row = ({ row, index }) => {
  const [open] = useState(index === 0);
  return h("tr", { "data-id": row.id, className: index % 2 ? "odd" : "even", style: { height: 20 + index, color: "red" } }, Object.keys(row).map(k => h(Cell, { key: k, value: String(row[k]), strong: k === "id" })), open ? h("td", null, "open & <ready>") : null);
};
const Table = ({ rows, filter }) => {
  const shown = useMemo(() => rows.filter(r => r.name.includes(filter)), [rows, filter]);
  return h("table", { id: "t" }, h("tbody", null, shown.map((row, index) => h(Row, { key: row.id, row, index }))));
};
const Page = ({ user, rows }) => h("html", null, h("head", null, h("title", null, `Orders of ${user}`)), h("body", null, h("form", { action: "/search" }, h("input", { name: "q", defaultValue: "x", type: "text" }), h("button", { disabled: true }, "Search")), h(Table, { rows, filter: "a" })));
const rows = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Ada ${i}`, city: ["Wien", "Köln"][i % 2], total: i * 3.5, note: `it's "${i}" <b>` }));
let length = 0;
const times = Number(process.argv[2]);
for (let i = 0; i < times; i++) length += renderToString(h(Page, { user: `u${i}`, rows })).length;
console.log(length);
