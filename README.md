# lokma-ci

Runs the engine tests of [Lokma](https://github.com/AsenaJs/lokma) on systems that its developers do not have at hand: Linux on arm64, macOS on arm64 and Windows on x64.

Nothing here starts by itself. In **Actions**, choose *Engine on another system* and *Run workflow*:

- **system**: one system for each run.
- **commit**: a branch or commit of `AsenaJs/lokma`.
- **tests**: `jit` runs the tests of the JIT, `quick` every unit of the engine once, `full` every unit with address checks and forced collections, `engine` the engine's own tests, test262 and random programs, without the JIT and with it.

The engine and its glue are in `src/quickjs` of the main repository, the tests in `src/quickjs/tests`.

## Bun's test suite

*Bun's test suite* (`suite.yml`) runs the tests of Bun, as they are in a commit of `AsenaJs/lokma`, on a finished Lokma program. The files are spread over several machines. Each machine prepares an Arch Linux container with the packages of one day of the Arch archive (on arm64 an Ubuntu container, see **system**), the released Bun that drives the run, PostgreSQL and Redis, and the packages of the tests from Bun's own lock files. Then it takes the network away from the container and runs the tests in it.

- **system**: `linux-x64`, the default, or `linux-arm64`. Arch Linux has no arm64 image, so the tests of arm64 run in an Ubuntu 26.04 image pinned by digest, with the packages of one day of the Ubuntu snapshot service (`suite/tools/packages-arm64.sh`), the Node of the x64 container from nodejs.org and the released Bun for `linux-aarch64`, both pinned by SHA-256. The C compiler is Ubuntu's clang, older than the one of the x64 container, so the two systems are compared through the released Bun of each.
- **commit**: the commit of `AsenaJs/lokma` whose tests run.
- **binary**: a release of this repository with one file of the same name and its sha256 in the text. `stock` runs the released Bun of the workflow in place of a Lokma program, on the tests of **commit**, which has to be named; `summary.txt` of such a run says so.
- **jit**: the JIT of the program, on or off.
- **parts** and **part**: how many machines, and one of them alone for a trial.
- **files**: test files or beginnings of their paths, for a small run.
- **asked_by**: who asked for the run, a role or a task.

GitHub gives the account 20 machines at a time, and the runs of `patch.yml` go first: this workflow and *What the cut loses* take 6 at a time when one of those waits or runs, and 16 otherwise. Large runs of both share one queue, so they never run side by side; GitHub keeps only one run waiting in such a queue, a third start cancels the one that waits.

The job summary names how many cases pass. The artifact `result` holds them file by file (`result.tsv`), what did not pass (`failures.tsv`), the seconds of each file (`times.tsv`) and the files without a result (`missing.list`). `suite/inventory/test-cases.tsv` is the list of files and their cases; `suite/inventory/times.tsv`, when it is there, makes the parts equal in time.
