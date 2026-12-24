# Publishing to npm

The workflow *Publish to npm* (`.github/workflows/publish.yml`) takes the four packages out of one finished run of `release.yml` and publishes them. Nothing starts it by itself.

1. Run *Release* for all systems. Note the number of the run.
2. Run *Publish to npm* with that number and *dry_run* on (the default). The summary of the job `check` lists name, version, size, sum and files of every package, and the job ends with `npm publish --dry-run`.
3. Run it again with *dry_run* off. The job `publish` waits for the approval of the environment `npm`, then publishes `@lokma/linux-x64`, `@lokma/linux-arm64`, `@lokma/darwin-arm64` and, when the three can be seen at the registry, `lokma`.

A version that is out already with the same content is skipped, so a run that stopped half way can be started again. A version that is out with other content stops the run.

The token is the secret `NPM_TOKEN` of the environment `npm`. Only the step that publishes gets it. The packages are published without provenance: npm asks for the `repository` of a package to be the repository of the workflow, and `repository` here names the source, `AsenaJs/lokma`.

`run.sh` checks the run, `check.py` the packages, `publish.sh` publishes, `install.sh` installs the published version and asks it for its version.
