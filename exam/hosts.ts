/// Compares the names and addresses that stand in two finished programs of the same commit, one of them watched.
///
/// usage: lokma hosts.ts <program> <the watched program of another system> <list of what was looked at>
///
/// The text of a program is its bytes and everything in it that is packed with zstd. A host is what follows `://`, or a
/// name that ends like one of the internet. Constants lie in the file without a border, so a name may have the end of
/// the one before it at its front: without `://` before it, it is no new one when a letter and then a name of the other
/// program are its end. A new part before a point is a new name.
/// Packed parts that cannot be opened alone (the language data) have to be the same bytes in both programs.
///
/// It ends with 0 when nothing is only in the first program that was not looked at, with 1 when that is a name of Bun's
/// makers, and with 3 when it cannot say: another commit, a new name, a part that only the first program has.
import { readFileSync } from "node:fs";

const magic = 0xfd2fb528;

/// The end of the zstd frame that begins at `at`, or 0 when none does.
function frameEnd(data: Buffer, at: number): number {
  const flags = data[at + 4];
  const single = (flags >> 5) & 1;
  const sizes = flags >> 6;
  if (flags & 8) return 0;
  let end = at + 5 + (single ? 0 : 1) + [0, 1, 2, 4][flags & 3] + (sizes ? 1 << sizes : single);
  for (;;) {
    if (end + 3 > data.length) return 0;
    const block = data.readUIntLE(end, 3);
    const kind = (block >> 1) & 3;
    if (kind === 3 || block >> 3 > 1 << 17) return 0;
    end += 3 + (kind === 1 ? 1 : block >> 3);
    if (block & 1) return end + (flags & 4 ? 4 : 0);
  }
}

function read(file: string) {
  const data = readFileSync(file);
  const texts = [data.toString("latin1")];
  const mark = Buffer.alloc(4);
  mark.writeUInt32LE(magic);
  let opened = 0;
  const closed = new Set<string>();
  for (let at = data.indexOf(mark); at >= 0; at = data.indexOf(mark, at + 4)) {
    const end = frameEnd(data, at);
    if (!end) continue;
    try {
      texts.push(Buffer.from(Bun.zstdDecompressSync(data.subarray(at, end))).toString("latin1"));
      opened++;
    } catch {
      closed.add(Bun.SHA256.hash(data.subarray(at, end), "hex"));
    }
  }
  const hosts = new Map<string, string>();
  const written = new Set<string>();
  const endings = "com|org|net|sh|io|dev|report|app|co|me|ai|run|cloud|info|build|land|rs|page|link|jp|de|uk|eu|us|cn";
  const pattern = new RegExp(`(?:[a-z][a-z0-9+.-]*://|(?<![\\w.$/@-]))((?:[a-z0-9][a-z0-9-]*\\.)+(?:${endings}))(?![a-z]*\\()|://(\\d+\\.\\d+\\.\\d+\\.\\d+)`, "g");
  for (const text of texts) {
    for (const found of text.matchAll(pattern)) {
      const host = found[1] ?? found[2];
      if (found[0].includes("://")) written.add(host);
      if (!hosts.has(host)) hosts.set(host, text.slice(Math.max(0, found.index - 50), found.index + found[0].length + 50).replace(/[^\x20-\x7e]+/g, " "));
    }
  }
  const commit = /0\.\d+\.\d+\+([0-9a-f]{9})(?![0-9a-f])/.exec(texts[0])?.[1];
  return { hosts, written, opened, closed, commit, size: data.length };
}

const [one, other, list] = process.argv.slice(2);
const mine = read(one);
const watched = read(other);
for (const [what, { size, commit, opened, closed, hosts }] of [["this program", mine], ["the watched one", watched]] as const)
  console.log(`${what}: ${size} bytes, commit ${commit}, ${opened} packed parts opened, ${closed.size} not, ${hosts.size} names`);

const lookedAt = new Map(readFileSync(list, "utf8").split("\n").filter(Boolean).map((line) => line.split("\t") as [string, string]));
const makers = /(^|\.)(bun\.(sh|com|report|dev)|oven\.sh)$/;
const theirs = [...watched.hosts.keys()];
const alone = [...mine.hosts].filter(([host]) => !watched.hosts.has(host) && (mine.written.has(host) || !theirs.some((known) => host.endsWith(known) && host.at(-known.length - 1) !== ".")));
const wrong = alone.filter(([host]) => makers.test(host));
const open: string[] = [];
if (!mine.commit || /^0+$/.test(mine.commit) || mine.commit !== watched.commit) open.push("the two programs do not say that they are of the same commit");
for (const known of ["registry.npmjs.org", "github.com"])
  if (!mine.hosts.has(known) || !watched.hosts.has(known)) open.push(`${known} is not found in both, so nothing here can be believed`);
const strange = [...mine.closed].filter((part) => !watched.closed.has(part)).length;
if (strange) open.push(`${strange} packed parts are only in this program and cannot be read`);
for (const [host, around] of alone) {
  const reason = lookedAt.get(host);
  console.log(`only in this program: ${host}, ${reason ?? "not looked at yet"}: ${around}`);
  if (!reason && !makers.test(host)) open.push(`${host} is only in this program and was not looked at`);
}
for (const [host] of wrong) console.log(`**WRONG**: ${host} is only in this program`);
for (const one of open) console.log(`**not run**: ${one}`);
if (!wrong.length && !open.length) console.log("**right by comparison**: this program names nobody whom the watched one does not name");
process.exit(wrong.length ? 1 : open.length ? 3 : 0);
