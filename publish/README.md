# Publishing to npm

The workflow *Publish to npm* (`.github/workflows/publish.yml`) takes the four packages out of one finished run of `release.yml` and publishes them. Nothing starts it by itself.

1. Run *Release* for all systems. Note the number of the run.
2. Run *Publish to npm* with that number and *dry_run* on (the default). The summary of the job `check` lists name, version, size, sum and files of every package, and the job ends with `npm publish --dry-run`.
3. Run it again with *dry_run* off. The job `publish` waits for the approval of the environment `npm`, then publishes the three packages of the systems (their names begin with what `package-prefix` at the top of this repository says) and, when the three can be seen at the registry, `lokma`.

Only what was built from a commit of the branch `lokma` is published: the job `packages` of the release prints `SOURCE <commit>`, and `check` compares it with that branch. A rehearsal goes on with another commit and says that it could not be published.

Every package must link Lokma's source at that commit in its `LICENSES.md`, the page must open, and no file of a package may hold a home folder of a computer that is not the runner, or a personal mail address.

`check` refuses to publish unless the README of `lokma` and the program in each package of a system hold `npm install -g lokma`, and while the README says that Lokma is not published. The program gives the command in the message of `lokma upgrade`, so the command goes back into the source before the release is built. A rehearsal goes on and says what is missing.

The empty package `lokma` that holds the name must have a lower version than the first release, such as `0.0.1`. A version can be used only once: with `0.1.0` taken, the run would put out the three system packages and stop at `lokma`. The tag `latest` moves by itself when the first real version is published.

A version that is out already with the same content is skipped, so a run that stopped half way can be started again. A version that is out with other content stops the run.

The token is the secret `NPM_TOKEN` of the environment `npm`. Only the step that publishes gets it. The packages are published without provenance: npm asks for the `repository` of a package to be the repository of the workflow, and `repository` here names the source, `AsenaJs/lokma`.

`run.sh` checks the run and its source, `check.py` the packages, `publish.sh` publishes, `install.sh` installs the published version and asks it for its version.
