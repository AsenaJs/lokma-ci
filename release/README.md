# The release

`.github/workflows/release.yml` builds Lokma for Linux x64, Linux arm64 and macOS arm64 and packs what npm gets. Nothing starts it by itself.

- **system**: one system, or `all`. Only `all` ends with the job `packages`: the four files for npm in one artifact, each with a line `SHA256 <sum> <file>` in the log, and a line `SOURCE <commit>`: the first job resolves the branch once, and all systems build that commit. `publish.yml` takes them from there.
- **commit**: a branch or commit of `AsenaJs/lokma`.
- **profile**: `none` builds without a recorded profile, to see that a build stands. `record` makes an instrumented build first, runs its load and keeps the profile. GitHub deletes it when nobody has used it for 7 days, `last` then ends within minutes and says so. `last` takes the profile that a run recorded last for the same system, macOS that of Linux arm64.
- **fresh**: compiles everything. Otherwise a run goes on with the finished parts of the one before. Parts are kept for `all` and for the branch `lokma` alone: GitHub keeps 10 GB, and the tools and profiles have to stay.

| File | Does |
|---|---|
| `source.sh` | Fetches one commit of the source |
| `stamp.py` | Gives every file of the source a time that depends on its content alone. The build decides by names, times and sizes, so finished parts of another run stay valid for files that did not change |
| `pins.ts` | Addresses, versions and checksums of the tools, read from the source's own `scripts/build/ci-images/spec.ts` |
| `linux.sh prepare` | Makes room on the machine, adds swap, puts Bun, LLVM, Rust and the files of Ubuntu 20.04 (glibc 2.31, libstdc++ of gcc 13) in place, each checked against its checksum |
| `linux.sh build` | The build. The finished program is `out/lokma`. Its two large links compile the same Rust, and a cache of ThinLTO cannot spare the second one: the trimmable link refuses it. With the kept parts comes a finished plan of the Rust crates, and nobody would ask cargo for their sources, so they are fetched first |
| `linux.sh proof` | Size, checksum, the versions of glibc that the program asks for (2.31 at most), and a server and a compiled program in containers of Ubuntu 20.04, Ubuntu 22.04 and Debian 12 |
| `linux.sh pack` | The package for npm, with `packages/lokma/pack.ts` of the source |
| `profile_for.py` | Makes a profile of one system fit the build of another one: the build gives every crate a hash that names the system, and it stands in every symbol of Rust. macOS is built on an Intel Mac, where the program cannot run and record, so it takes the last profile of Linux arm64 |
| `macos.yml` | The build for macOS as a workflow of its own: Rust in a job on Linux, the rest on a Mac with an Apple chip. `release.yml` calls it |
| `macos.sh prepare`, `build`, `pack` | The build for macOS arm64, made on a Mac with an Apple chip and its own Xcode. The link is trimmable as on Linux, so `--trim` and `--sealed` work there. `prepare` and `pack` as on Linux |
| `sealed-macos.sh`, `sign-again.sh`, `../languages/run.py` | After every build for macOS: small programs cut in three orders, programs with languages against the stock Bun, and programs that `codesign` signs again, also with the hardened runtime |
| `kept.yml` | Whether each program of the cut keeps the same parts on macOS as on Linux x64. A run of `all` ends without the job `packages` when one does not. `macos.sh kept-tool` makes the tool for it |
| `exam.sh` | Unpacks the package on a clean machine and starts `exam/run.sh` with the program in it |

Bun 1.5.0 builds Lokma: the data for languages and dates come out of the Bun that builds, so another version is another Lokma.
