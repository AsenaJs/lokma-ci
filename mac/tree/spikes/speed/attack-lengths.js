var say = typeof console === "object" ? console.log : print;
var show = function (v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (typeof v === "symbol" || typeof v === "bigint") return String(v);
    if (v === null || typeof v !== "object") return Object.is(v, -0) ? "-0" : String(v);
    if (Array.isArray(v) || ArrayBuffer.isView(v)) return "[" + Array.prototype.map.call(Array.from(v), show).join() + "]";
    return "{" + Reflect.ownKeys(v).map(function (k) { return String(k) + ":" + show(v[k]); }).join() + "}";
};
var asked = 0;
var lengths = {
    "-1": -1, "-0": -0, "-0.5": -0.5, "-4294967295": -4294967295, "-4294967294": -4294967294, "-Infinity": -Infinity, "NaN": NaN, "0.5": 0.5, "1.9": 1.9,
    "'2'": "2", "'-1'": "-1", "'x'": "x", "null": null, "undefined": undefined, "true": true, "[2]": [2],
    "2^31": 2 ** 31, "2^32-1": 2 ** 32 - 1, "2^32": 2 ** 32, "2^32+1": 2 ** 32 + 1, "2^32+2": 2 ** 32 + 2, "2^53-1": 2 ** 53 - 1, "2^53": 2 ** 53, "2^53+2": 2 ** 53 + 2, "1e300": 1e300, "Infinity": Infinity,
    "valueOf 2": { valueOf: function () { asked++; return 2; } }, "valueOf -1": { valueOf: function () { asked++; return -1; } },
    "valueOf throws": { valueOf: function () { asked++; throw new TypeError("thrown by valueOf"); } }, "symbol": Symbol("s"), "2n": 2n, "-1n": -1n,
};
var third = function (o) { return Object.defineProperty(o, 2, { get: function () { throw new RangeError("the third was asked for"); }, enumerable: true, configurable: true }); };
var like = function (length, a, b) { return third({ length: length, 0: a, 1: b }); };
var listProxy = function (length, target) { return new Proxy(target || ["a", "b"], { has: function (t, k) { return k === "2" || Reflect.has(t, k); }, get: function (t, k, r) { if (k === "length") return length; if (k === "2") throw new RangeError("the third was asked for"); return Reflect.get(t, k, r); } }); };
var given = function () { return Array.prototype.slice.call(arguments).length + ":" + Array.prototype.join.call(arguments, "|"); };
function Made() { this.given = given.apply(null, Array.prototype.slice.call(arguments)); }
var argumentsWith = function (length) { return (function () { arguments.length = length; return third(arguments); })("a", "b"); };
var strictArgumentsWith = function (length) { "use strict"; return (function () { "use strict"; arguments.length = length; return third(arguments); })("a", "b"); };
var generic = function (name) { var rest = Array.prototype.slice.call(arguments, 1); return function (length) { return Array.prototype[name].apply(like(length, "a", "b"), rest); }; };
var users = {
    "apply": function (n) { return given.apply(null, like(n, "a", "b")); },
    "apply arguments": function (n) { return given.apply(null, argumentsWith(n)); },
    "Reflect.apply": function (n) { return Reflect.apply(given, null, like(n, "a", "b")); },
    "Reflect.construct": function (n) { return Reflect.construct(Made, like(n, "a", "b")).given; },
    "apply of a proxy": function (n) { return given.apply(null, listProxy(n)); },
    "spread arguments": function (n) { return [...argumentsWith(n)]; },
    "spread strict arguments": function (n) { return [...strictArgumentsWith(n)]; },
    "spread into a call": function (n) { return given(...argumentsWith(n)); },
    "spread into new": function (n) { return new Made(...argumentsWith(n)).given; },
    "destructuring": function (n) { var [a, b] = argumentsWith(n); return [a, b]; },
    "for of": function (n) { var out = []; for (var v of argumentsWith(n)) out.push(v); return out; },
    "for of a proxy": function (n) { var out = []; for (var v of listProxy(n)) out.push(v); return out; },
    "spread a proxy": function (n) { return [...listProxy(n)]; },
    "values": function (n) { var o = like(n, "a", "b"); o[Symbol.iterator] = Array.prototype.values; return [...o]; },
    "keys": function (n) { var it = Array.prototype.keys.call(like(n, "a", "b")); return [it.next(), it.next(), it.next()]; },
    "entries": function (n) { var it = Array.prototype.entries.call(like(n, "a", "b")); return [it.next(), it.next()]; },
    "Array.from": function (n) { return Array.from(like(n, "a", "b")); },
    "Array.from arguments": function (n) { return Array.from(argumentsWith(n)); },
    "String.raw": function (n) { return String.raw({ raw: like(n, "a", "b") }, 1, 2, 3); },
    "Uint8Array": function (n) { return new Uint8Array(like(n, 7, 8)); },
    "Uint8Array.from": function (n) { return Uint8Array.from(like(n, 7, 8)); },
    "Uint8Array set": function (n) { var t = new Uint8Array(4); t.set(like(n, 7, 8)); return t; },
    "ownKeys": function (n) { return Reflect.ownKeys(new Proxy({}, { ownKeys: function () { return like(n, "a", "b"); } })); },
    "Object.keys of a proxy": function (n) { return Object.keys(new Proxy({ a: 1, b: 2 }, { ownKeys: function () { return like(n, "a", "b"); } })); },
    "replace": function (n) { var r = /x/; r.exec = function () { var o = like(n, "x", "y"); o.index = 1; return o; }; return "axb".replace(r, "[$&$1]"); },
    "replace by a function": function (n) { var r = /x/; r.exec = function () { var o = like(n, "x", "y"); o.index = 1; return o; }; return "axb".replace(r, function () { return "[" + Array.prototype.join.call(arguments, "|") + "]"; }); },
    "split": function (n) { var done = false, r = { constructor: { [Symbol.species]: function () { return { lastIndex: 0, exec: function () { if (done || this.lastIndex !== 1) return null; done = true; this.lastIndex = 2; return like(n, "x", "y"); } }; } }, flags: "" }; return RegExp.prototype[Symbol.split].call(r, "axb"); },
    "JSON.stringify": function (n) { return JSON.stringify(listProxy(n)); },
    "JSON.stringify replacer": function (n) { return JSON.stringify({ a: 1, b: 2, c: 3 }, listProxy(n)); },
    "JSON.parse reviver": function (n) { var seen = []; JSON.parse('{"p":0,"q":0}', function (k, v) { if (k === "p") this.q = listProxy(n, ["a", "b"]); else seen.push(k); return v; }); return seen; },
    "concat": function (n) { var o = like(n, "a", "b"); o[Symbol.isConcatSpreadable] = true; return ["z"].concat(o); },
    "flat": function (n) { return [listProxy(n)].flat(); },
    "bind": function (n) { var f = function () {}; Object.defineProperty(f, "length", { value: n }); return f.bind(null, 1).length; },
    "join": generic("join"), "toString": function (n) { var o = like(n, "a", "b"); o.join = Array.prototype.join; return Array.prototype.toString.call(o); },
    "indexOf": generic("indexOf", "a"), "includes": generic("includes", "b"), "at": generic("at", 0), "forEach": function (n) { var out = []; Array.prototype.forEach.call(like(n, "a", "b"), function (v) { out.push(v); }); return out; },
    "map": generic("map", function (v) { return v + v; }), "filter": generic("filter", function () { return true; }), "every": generic("every", function () { return true; }), "some": generic("some", function () { return false; }),
    "find": generic("find", function () { return false; }), "findIndex": generic("findIndex", function (v) { return v === "b"; }), "reduce": generic("reduce", function (a, b) { return a + b; }), "slice": generic("slice", 0, 2), "flatMap": generic("flatMap", function (v) { return [v, v]; }),
    "push": function (n) { var o = { length: n }; Array.prototype.push.call(o, "z"); return o; }, "pop": function (n) { var o = { length: n }; Array.prototype.pop.call(o); return o; },
    "length of a list": function (n) { var l = ["a", "b"]; l.length = n; return l.length; }, "new Array": function (n) { return new Array(n).length; },
};
if (typeof Buffer === "function" && typeof process === "object") {
    users["Buffer.from"] = function (n) { return Buffer.from(like(n, 7, 8)); };
    users["Buffer.from a proxy"] = function (n) { return Buffer.from(listProxy(n, [7, 8])); };
    users["Buffer.concat"] = function (n) { return Buffer.concat(listProxy(n, [Buffer.from("a"), Buffer.from("b")])); };
    users["Headers"] = function (n) { return [...new Headers(listProxy(n, [["a", "1"], ["b", "2"]]))]; };
    users["URLSearchParams"] = function (n) { return String(new URLSearchParams(listProxy(n, [["a", "1"], ["b", "2"]]))); };
}
var rounds = typeof ROUNDS === "number" ? ROUNDS : 1;
for (var u in users) for (var l in lengths) {
    var out;
    for (var round = 0; round < rounds; round++) {
        asked = 0;
        try { out = show(users[u](lengths[l])); } catch (e) { out = "! " + (e && e.name) + (e && e.message === "the third was asked for" ? ": the third was asked for" : ""); }
    }
    say(u + "\t" + l + "\t" + out.slice(0, 160) + (asked > 0 ? "\tasked " + asked : ""));
}
say("done " + Object.keys(users).length * Object.keys(lengths).length);
