# The exam

One script decides on each system whether a finished `lokma` may come out. It is started with the program out of the package, or with the package itself:

```sh
exam/run.sh <path of lokma, or a package with it (.tgz)> <linux-x64 | linux-arm64 | darwin-arm64> [point ...]
exam/containers.sh <the same> <linux-x64 | linux-arm64> [point ...]
exam/engine.sh <source of lokma> <quickjs-ng with test262, or a new folder for it> [random programs]
```

`run.sh` needs bash 3.2 and what Ubuntu, Debian and macOS bring along. `containers.sh` needs Docker, and `engine.sh` needs clang.

| Ends with | Meaning |
|---|---|
| 0 | every point ran and is right |
| 1 | something is wrong |
| 2 | started in a wrong way |
| 3 | nothing is wrong, but a point did not run. That is no pass |

## Points

Every folder in `points/` is one point. It is copied to a new folder, and there `run` is started with bash, or `main.*` with Lokma if there is no `run`. What it prints and its exit code have to be the same as `expected.txt`.

| File | Meaning |
|---|---|
| `expected.txt` | The right answer. It comes from the stock Bun 1.5.0, never from Lokma |
| `by-hand` | The right answer cannot come from Bun, and why |
| `known.txt`, `known-<system>.txt`, `known-<system>-<word>.txt`, `known.md` | How Lokma differs on purpose, on every system or on one, and why. The table says "known". When the program gives the right answer again, the row is "right" by itself, and `known…` is deleted, so that the fault cannot come back as "known". The lead of a release decides what is known, never the exam |
| `needs` | `network`, `modules` (the network or `EXAM_MODULES`) or `compiler`. Without it the point is "not run". With `no-localtime` it is asked only on a system without `/etc/localtime`, elsewhere it "does not apply" |
| `seconds` | The time limit, 60 when there is none |
| `once` | Only as delivered, not with the other settings of the JIT |

A program with the JIT takes the exam three times: as delivered, with the other setting, and with every function translated at its first call (`LOKMA_JIT=1`). The other setting is off (`LOKMA_JIT=0`) where the JIT is on by default, and on (`LOKMA_JIT=40`, the usual number of calls) where it is off by default. The program itself says which of the two it is (`process.versions.jit`), nothing here has to change when the default does. A setting that does not take effect is "not run".

The program in `points/90-numbers` measures start, memory and speed. These numbers have no limit. The sizes come from the points that build something.

To add a point, write its folder and record the answer with the stock Bun: `EXAM_RECORD=1 exam/run.sh <bun> linux-x64 <point>`. Read `expected.txt` before it is checked in.

## Settings

| Variable | Meaning |
|---|---|
| `EXAM_NETWORK` | 1: packages may be fetched from npm. That is the default at GitHub, elsewhere it is 0 |
| `EXAM_MODULES` | A `node_modules` with the packages of `points/24-asena`, instead of the network |
| `EXAM_SHA256` | The sum that the build printed. Another program is refused |
| `EXAM_MODES` | Some of `delivered`, `off`, `usual`, `all` |
| `EXAM_SECONDS` | No time limit of a point is longer than this |
| `EXAM_FOLDER` | Where the working folder is made |
| `EXAM_JIT` | For `engine.sh`, 0: the engine is delivered without the JIT |

## Packages

The points with packages name exact versions and compare the sums in `bun.lock` with known ones. `points/24-asena` is a small server with [AsenaJS](https://github.com/AsenaJs), whose packages have the MIT license. They are fetched, not kept here.

## Containers

`images.txt` names the images with their digest. `-` in place of the digest takes the tag as it is today, and the table then shows its digest and "not pinned". `without-tzdata` deletes `/usr/share/zoneinfo` and `/etc/localtime` first: every time zone has to be right there too, and `points/29-zones` shows what a program does when it is not. The containers have no network, so the points that need one, or a compiler, are asked outside of them.

## Engine

`engine.sh` builds the engine with the JIT and runs quickjs-ng's own tests and test262 with it as delivered. Then the script of the source, `src/quickjs/tests/jit/engine.sh`, runs both again without the JIT and with every function translated, and random programs beside them: they have to give the same.

`engine-known.txt` holds what is known to differ. Everything else that fails is wrong. Its line `test262 …` holds the errors and tests of the whole suite, for those who read a run from outside; the scripts here compare the names only.

- The files of test262: the stock Bun fails the same ones.
- The files of quickjs-ng: they ask for the texts of its errors, and Lokma gives those of Bun, or they ask for something that Lokma does as Bun, such as the order after a comparison that answers `false`. A file ends at its first difference, what comes after it is not asked. The number of errors that quickjs-ng prints does not count them.

## Connections

`exam/watch.sh <path of lokma> <system>` watches what a finished program asks for by itself, in the environment of a stranger. On Linux it needs python3, `ip` and either a user who may make a network of its own or, at GitHub, `sudo`: everything runs in a network where every address leads back to the watcher, and nothing gets out. On macOS the network is the real one, and a library that dyld loads into the program (`watch-mac.c`, compiled with the clang of Xcode, no rights needed) writes down every name, address and started program; `tcpdump` watches beside it where `sudo` is allowed. A program that makes system calls past Apple's library would not be seen by the library, only by `tcpdump`. Programs whose requests are known run first, and when one of them is not seen, the answer is "not run". The table names everything that was asked for. A command that asks for more than its user did is wrong. `install` may ask for the registry also when there is nothing to install: it looks the name up at its start, before it has read what is wanted.

`exam/connections.sh` calls it. When the watcher sees nothing on macOS, the names and addresses in the finished file are compared with those in the Linux program of the same commit, which was watched (`hosts.ts`, run by the program itself). Nothing new, or only names that stand with a reason in `hosts-looked-at.tsv`, is "right by comparison", which is less than "right". A new name of Bun's makers is wrong, any other new name is "not run" until somebody has looked at it. The comparison does not see a name that a compiler has put into the machine code in pieces, nor what the libraries of macOS ask for.

## Claims

`exam/claims.sh <path of lokma> <system> <README.md of the package>` measures again what the README of the package says. It needs python3. Every file and every console session is taken out of the text and run, so a new example is asked without a change here.

Which sentences it looks for stands in one place, `claims.tsv`: the systems, what is measured, and the sentence as a pattern, with a tab between them. Line breaks in the README count as spaces. The group in the pattern is the number that is compared.

- **Add a claim:** one line in `claims.tsv`. A program that it needs goes to `claims/`; the files that the README shows are there by themselves.
- **Take one out:** delete its line, in the same commit that says why. Never leave a line for a sentence that is gone: a sentence that is not found is named ("not found: …") and counts as "not run".
- **Before a release:** while the README says that Lokma is not published, `release/exam.sh` reports its claims and does not count them.
- **Try it:** `exam/claims.sh <lokma> <system> <README.md>` on any program.

| What is measured | Right when |
|---|---|
| `session` | the command stands in a console session of the README (it is run there) |
| `size <program> [variables and flags]` | the compiled program rounds to the megabytes of the sentence |
| `more <program> than <other>` | the difference of the two does |
| `keeps <program> <flags>` | with the flags it is at least 1 MB larger |
| `whole <program> [flags]` | it is about as large as lokma |
| `refuses <program> <flags>` | the build ends with the message that this is not there yet |
| `runs <program> <variables and flags>` | it is built, starts and ends with 0 |
| `glibc` | the program asks for no newer C library |
| `jit off`, `jit switch` | the JIT is off, or on with the value of the sentence |
| `elsewhere` | the sentence is there. The table says "not measured here" |
