const names = ["0", "1", "00", "01", "-0", "-1", "1.0", "1e3", "", " 1", "2147483646", "2147483647", "2147483648", "2147483649", "4294967293", "4294967294", "4294967295", "4294967296", "9007199254740991", "9007199254740993", "__proto__", "constructor", "toString", "a"];
const lines = [];
const show = object => {
    const own = Object.getOwnPropertyDescriptors(object);
    return Reflect.ownKeys(own).map(key => `${String(key)}:${typeof own[key].value}:${String(own[key].value)}:${+own[key].writable}${+own[key].enumerable}${+own[key].configurable}`).join("|");
};
const say = (what, make) => {
    let last, seen = new Set();
    for (let i = 0; i < 90; i++) {
        try { last = show(make(i)).replaceAll(`:${i}:`, ":i:").replaceAll(`:${i * 10}:`, ":ten:"); } catch (error) { last = error.name; }
        if (i > 1) seen.add(last);
    }
    lines.push(`${what} ${seen.size} ${[...seen].slice(0, 3).join(" / ")}`);
};
const put = [
    ["parse", (list) => i => JSON.parse(`{${list.map((name, at) => `${JSON.stringify(name)}:${at ? i * 10 : i}`).join()}}`)],
    ["literal", (list) => new Function("i", `return {${list.map((name, at) => `${JSON.stringify(name)}:${at ? "i * 10" : "i"}`).join()}}`)],
    ["computed", (list) => new Function("i", `return {${list.map((name, at) => `[${JSON.stringify(name)}]:${at ? "i * 10" : "i"}`).join()}}`)],
    ["entries", (list) => i => Object.fromEntries(list.map((name, at) => [name, at ? i * 10 : i]))],
    ["spread", (list) => { const make = new Function("i", `return {${list.map((name, at) => `[${JSON.stringify(name)}]:${at ? "i * 10" : "i"}`).join()}}`); return i => ({ ...make(i) }); }],
    ["assign", (list) => { const make = new Function("i", `return {${list.map((name, at) => `[${JSON.stringify(name)}]:${at ? "i * 10" : "i"}`).join()}}`); return i => Object.assign({ z: 1 }, make(i)); }],
    ["clone", (list) => { const make = new Function("i", `return {${list.map((name, at) => `[${JSON.stringify(name)}]:${at ? "i * 10" : "i"}`).join()}}`); return i => structuredClone(make(i)); }],
    ["written", (list) => i => { const object = {}; list.forEach((name, at) => { object[name] = at ? i * 10 : i; }); return object; }],
    ["revived", (list) => i => JSON.parse(JSON.stringify(Object.fromEntries(list.map((name, at) => [name, at ? i * 10 : i]))), (key, value) => value)],
    ["rest", (list) => { const make = new Function("i", `return {q: 5, ${list.map((name, at) => `[${JSON.stringify(name)}]:${at ? "i * 10" : "i"}`).join()}}`); return i => { const { q, ...rest } = make(i); return rest; }; }],
];
for (const [what, build] of put) {
    for (const one of names) say(`${what} [${one}]`, build([one]));
    for (const one of names) for (const other of names) if (one !== other) say(`${what} [${one}] [${other}]`, build([one, other]));
    for (const one of names) say(`${what} a [${one}] b`, build(["a1", one, "b1"]));
    for (const many of [15, 16, 17, 63, 64, 65]) for (const one of ["2147483648", "4294967294", "7", "a"]) say(`${what} ${many} and [${one}]`, build([...Array.from({ length: many }, (_, at) => `k${at}`), one]));
}
say("headers", i => ({ all: JSON.stringify([...new Response(null, { status: 200 + i % 90, headers: { "2147483648": String(i), "4294967294": "x", b: "y" } }).headers]) .replaceAll(String(i), "i") }));
say("options", i => { const { status, statusText } = new Response(null, { "4294967294": 1, status: 201, "2147483648": 2, statusText: "fine" }); return { status, statusText }; });
console.log(lines.join("\n"));
console.log(lines.length, "lines");
