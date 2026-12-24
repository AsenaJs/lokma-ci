import { join, resolve } from "node:path";

const [source, system] = process.argv.slice(2);
const { pins } = await import(join(resolve(source!), "scripts/build/ci-images/spec.ts"));
const arch = system === "linux-arm64" ? "aarch64" : "x64";
const cpu = arch === "x64" ? "x86_64" : "aarch64";
const deb = arch === "x64" ? "amd64" : "arm64";
const ubuntu = arch === "x64" ? "http://archive.ubuntu.com/ubuntu" : "http://ports.ubuntu.com/ubuntu-ports";
const { llvm, rust, glibcSysroot } = pins;
const package_ = (one: { directory: string; name: string; version: string }) =>
  `${ubuntu}/pool/main/${one.directory}/${one.name}_${one.version}_${deb}.deb`;

const values: Record<string, string> = {
  CPU: cpu,
  DEB: deb,
  LLVM_URL: `https://github.com/llvm/llvm-project/releases/download/llvmorg-${llvm.version}/LLVM-${llvm.version}-Linux-${arch === "x64" ? "X64" : "ARM64"}.tar.xz`,
  LLVM_SHA256: llvm.sha256[arch],
  LLVM_MAJOR: llvm.version.split(".")[0],
  ICU_URL: package_(llvm.icu),
  ICU_SHA256: llvm.icu.sha256[arch],
  RUSTUP_URL: `https://static.rust-lang.org/rustup/archive/${rust.rustup}/${cpu}-unknown-linux-gnu/rustup-init`,
  RUSTUP_SHA256: rust.rustupSha256[arch === "x64" ? "linux-x64" : "linux-aarch64"],
  RUST_CHANNEL: rust.channel,
  UBUNTU_IMAGE: glibcSysroot.ubuntu.image,
  GCC_URL: `${glibcSysroot.gccDebs.url}/gcc-13-focal-${deb}.tar.gz`,
  GCC_SHA256: glibcSysroot.gccDebs.sha256[arch],
  LIBC_DEBS: glibcSysroot.debs.map((one: any) => `${package_(one)}=${one.sha256[arch]}`).join(" "),
};
for (const [name, value] of Object.entries(values)) console.log(`${name}='${value}'`);
