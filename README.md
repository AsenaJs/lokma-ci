# lokma-ci

Runs the engine tests of [Lokma](https://github.com/AsenaJs/lokma) on systems that its developers do not have at hand: Linux on arm64, macOS on arm64 and Windows on x64.

There is one workflow, and nothing starts it by itself. In **Actions**, choose *Engine on another system* and *Run workflow*:

- **system**: one system for each run.
- **commit**: a branch or commit of `AsenaJs/lokma`.
- **tests**: `jit` runs the tests of the JIT, `quick` every unit of the engine once, `full` every unit with address checks and forced collections, `engine` the engine's own tests, test262 and random programs, without the JIT and with it.

The engine and its glue are in `src/quickjs` of the main repository, the tests in `src/quickjs/tests`.
