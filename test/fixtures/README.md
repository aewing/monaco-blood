# Test fixtures

`upstream/` holds unmodified files from [Blood](https://github.com/anomalyco/blood) at `v0.0.23`, under the [MIT license](upstream/LICENSE) that comes with them:

- `blood.tmLanguage.json`, the official TextMate grammar, from `editors/textmate/`.
- `examples/`, the examples that ship with the toolchain, from `skills/blood/examples/`.
- `pkg/` and `std/`, a sample of Blood's packages and standard library.

`snippets.blood` belongs to this package and covers syntax those files don't use.

To follow a new Blood release, replace the files in `upstream/` and run the tests. A failure shows where the grammar changed.
