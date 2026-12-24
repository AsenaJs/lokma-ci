import zlib from "node:zlib";

const equal = (what: string, got: unknown, wanted: unknown) => console.log(what, got === wanted ? "right" : `WRONG: ${got}`);
const text = Buffer.from("small programs from large projects. ".repeat(3000));
equal("gunzip", Buffer.from(Bun.gunzipSync(Buffer.from("H4sIAAAAAAACA8tIzcnJVyjPL8pJAQCFEUoNCwAAAA==", "base64"))).toString(), "hello world");
equal("inflate", zlib.inflateSync(Buffer.from("eJzLSM3JyVcozy/KSQEAGgsEXQ==", "base64")).toString(), "hello world");
equal("brotli", zlib.brotliDecompressSync(Buffer.from("CwWAaGVsbG8gd29ybGQD", "base64")).toString(), "hello world");
equal("crc32", zlib.crc32("123456789"), 0xcbf43926);
for (const [name, pack, open] of [
  ["gzip", zlib.gzipSync, zlib.gunzipSync],
  ["deflate", zlib.deflateSync, zlib.inflateSync],
  ["raw", zlib.deflateRawSync, zlib.inflateRawSync],
  ["brotli", zlib.brotliCompressSync, zlib.brotliDecompressSync],
  ["zstd", zlib.zstdCompressSync, zlib.zstdDecompressSync],
  ["Bun.gzip", Bun.gzipSync, Bun.gunzipSync],
  ["Bun.zstd", Bun.zstdCompressSync, Bun.zstdDecompressSync],
] as [string, (data: any) => Uint8Array, (data: any) => Uint8Array][]) {
  const packed = pack(text);
  equal(name, packed.length < 2000 && Buffer.from(open(packed)).equals(text), true);
}
const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip")).pipeThrough(new DecompressionStream("gzip"));
equal("streams", (await new Response(stream).bytes()).length, text.length);
const parts: Buffer[] = [];
const gzip = zlib.createGzip();
gzip.on("data", (part) => parts.push(part));
for (let i = 0; i < 100; i++) gzip.write(`part ${i}\n`);
await new Promise<void>((done) => gzip.end(done));
equal("node stream", zlib.gunzipSync(Buffer.concat(parts)).toString().split("\n")[99], "part 99");
try {
  zlib.gunzipSync(Buffer.from("not packed"));
} catch (error) {
  equal("wrong data", (error as any).code, "Z_DATA_ERROR");
}
