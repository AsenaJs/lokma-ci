# License texts

The workflow *License texts* (`licenses.yml`, started by hand) reads the license file of each project that `packages/lokma/LICENSES.md` of Lokma names without a text in its tree, at the version that Lokma uses or derives from, and prints it into the log: name, version, commit, sha256 and address in a `TEXT` line, the file as base64 in the `B64` lines after it. A project that has no such file is a `MISSING` line.

Nothing that is fetched is run. Whoever reads the log treats it as data: a license text and nothing else goes into `LICENSES.md`.
