import crypto from "node:crypto";

const equal = (what: string, got: unknown, wanted: unknown) => console.log(what, got === wanted ? "right" : `WRONG: ${got}`);
const of = (name: string, text: string) => crypto.createHash(name).update(text).digest("hex");
equal("md5", of("md5", "abc"), "900150983cd24fb0d6963f7d28e17f72");
equal("sha1", of("sha1", "abc"), "a9993e364706816aba3e25717850c26c9cd0d89d");
equal("sha256", of("sha256", "abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
equal("sha512", of("sha512", "abc"), "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f");
equal("sha3-256", of("sha3-256", "abc"), "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532");
equal("hmac", crypto.createHmac("sha256", "Jefe").update("what do ya want for nothing?").digest("hex"), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
equal("pbkdf2", crypto.pbkdf2Sync("password", "salt", 2, 20, "sha1").toString("hex"), "ea6c014dc72d6f8ccd1ed92ace1d41f0d8de8957");
equal("scrypt", crypto.scryptSync("password", "NaCl", 64, { N: 1024, r: 8, p: 16, maxmem: 64 * 1024 * 1024 }).toString("hex"), "fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640");
equal("hkdf", Buffer.from(crypto.hkdfSync("sha256", Buffer.alloc(22, 0x0b), Buffer.from("000102030405060708090a0b0c", "hex"), Buffer.from("f0f1f2f3f4f5f6f7f8f9", "hex"), 42)).toString("hex"), "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865");
const cipher = crypto.createCipheriv("aes-128-ecb", Buffer.from("000102030405060708090a0b0c0d0e0f", "hex"), null).setAutoPadding(false);
equal("aes", cipher.update("00112233445566778899aabbccddeeff", "hex", "hex") + cipher.final("hex"), "69c4e0d86a7b0430d8cdb78070b4c55a");
const gcm = crypto.createCipheriv("aes-256-gcm", Buffer.alloc(32), Buffer.alloc(12));
equal("gcm", gcm.update(Buffer.alloc(16)).toString("hex") + gcm.final("hex") + gcm.getAuthTag().toString("hex"), "cea7403d4d606b6e074ec5d3baf39d18d0d1c8a799996bf0265b98b5d48ab919");
equal("web digest", Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("abc"))).toString("hex").slice(0, 8), "ba7816bf");
const web = (await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"])) as CryptoKey;
const iv = crypto.getRandomValues(new Uint8Array(12));
const secret = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, web, Buffer.from("a secret"));
equal("web aes", Buffer.from(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, web, secret)).toString(), "a secret");
for (const [type, options, hash] of [["rsa", { modulusLength: 2048 }, "sha256"], ["ec", { namedCurve: "secp384r1" }, "sha384"], ["ed25519", {}, null]] as const) {
  const { privateKey, publicKey } = (crypto.generateKeyPairSync as any)(type, options);
  const signed = crypto.sign(hash, Buffer.from("text"), privateKey);
  equal(type, crypto.verify(hash, Buffer.from("text"), publicKey, signed) && !crypto.verify(hash, Buffer.from("texT"), publicKey, signed), true);
}
const [a, b] = [crypto.generateKeyPairSync("x25519"), crypto.generateKeyPairSync("x25519")];
equal("x25519", crypto.diffieHellman({ privateKey: a.privateKey, publicKey: b.publicKey }).equals(crypto.diffieHellman({ privateKey: b.privateKey, publicKey: a.publicKey })), true);
equal("password", (await Bun.password.verify("pass", await Bun.password.hash("pass", { algorithm: "argon2id", memoryCost: 1024, timeCost: 2 }))) && !(await Bun.password.verify("word", await Bun.password.hash("pass", { algorithm: "bcrypt", cost: 4 }))), true);
equal("bcrypt", await Bun.password.verify("U*U", "$2a$05$CCCCCCCCCCCCCCCCCCCCC.E5YPO9kmyuRGyh0XouQYb4YMJKvyOeW"), true);
equal("wyhash", Bun.hash("hello world").toString(16), "668d5e431c3b2573");
equal("crc32", Bun.hash.crc32("123456789"), 0xcbf43926);
equal("xxhash", Bun.hash.xxHash64("").toString(16), "ef46db3751d8e999");
equal("random", new Set(Array.from({ length: 1000 }, () => crypto.randomUUID())).size, 1000);
equal("uuid", /^[0-9a-f]{8}-[0-9a-f]{4}-7/.test(Bun.randomUUIDv7()), true);
