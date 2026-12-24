import { createPublicKey, generateKeyPairSync, sign } from "node:crypto";

/// A certificate for localhost, signed by itself, made without any other program.
export function certificate() {
  const length = (n: number) => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255]);
  const item = (tag: number, ...parts: Uint8Array[]) => {
    const body = Buffer.concat(parts);
    return Buffer.concat([Buffer.from([tag, ...length(body.length)]), body]);
  };
  const sequence = (...parts: Uint8Array[]) => item(0x30, ...parts);
  const hex = (text: string) => Buffer.from(text, "hex");
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const name = sequence(item(0x31, sequence(hex("0603550403"), item(0x0c, Buffer.from("localhost")))));
  const time = (ms: number) => item(0x18, Buffer.from(new Date(ms).toISOString().replace(/[-:T]|\.\d+/g, "")));
  const algorithm = sequence(hex("06082a8648ce3d040302"));
  const names = sequence(item(0x82, Buffer.from("localhost")), item(0x87, Buffer.from([127, 0, 0, 1])));
  const extensions = item(
    0xa3,
    sequence(
      sequence(hex("0603551d11"), item(0x04, names)),
      sequence(hex("0603551d13"), hex("0101ff"), item(0x04, sequence(hex("0101ff")))),
    ),
  );
  const body = sequence(
    hex("a003020102"),
    item(0x02, hex("01")),
    algorithm,
    name,
    sequence(time(Date.now() - 86_400_000), time(Date.now() + 86_400_000)),
    name,
    createPublicKey(publicKey.export({ type: "spki", format: "pem" })).export({ type: "spki", format: "der" }),
    extensions,
  );
  const signature = item(0x03, Buffer.from([0]), sign("sha256", body, privateKey));
  const text = sequence(body, algorithm, signature).toString("base64").replace(/.{64}/g, "$&\n").trimEnd();
  return {
    cert: `-----BEGIN CERTIFICATE-----\n${text}\n-----END CERTIFICATE-----\n`,
    key: privateKey.export({ type: "pkcs8", format: "pem" }) as string,
  };
}
