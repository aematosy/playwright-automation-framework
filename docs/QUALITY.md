# Test quality

**English** · [Español](es/QUALITY.md)

How to know whether a test is worth trusting. Back to the [README](../README.md).

## The checks

| Command | What it does |
|---|---|
| `npm run flow:verify -- <file.spec.ts>` | Types, lint, duplicates, forbidden patterns, credentials, three runs in a row, and that each test checks a result |
| `npm run flow:mutate -- <file.spec.ts>` | Removes the actions of a test, one by one, and expects it to fail. If it still passes, the test does not prove that the action works. Those it cannot remove, because the test uses what they return, are listed and the result is `PARCIAL` |
| `npm run flow:check` | Fails if there are duplicate locators. It also runs in CI |
| `npm run flow:pr` | Does the [technical review of a pull request](#pull-requests) |
| `npm run flow:plan -- <recording.json>` | Compares a [recording](#testflow-recordings) with the Page Objects |
| `npm run -s report:quality` | Gathers the [state of the quality](#state-of-the-quality) |
| `npm run report:failures` | Groups the errors of a run and points to their evidence |

`flow:verify` and `flow:mutate` repeat the actions of the test: outside a demo, do not use them if they buy, delete or send something. `flow:mutate` works on a disposable copy of the project and does not check whether the expected values are right.

**An example.** In [toolshop](../tests/toolshop), 35 errors were introduced on purpose, and the tests detected all 35.

## State of the quality

`npm run -s report:quality` runs no test. It reports:

- **Coverage:** tests per site and type, and pages or actions that no test uses.
- **Known defects:** where they are, since when, and whether they were still open last night.
- **Nightly history and CI:** trend, unstable or slower tests, and new, renamed or deleted tests.

**It gives no coverage percentage:** the framework does not know about screens nobody has automated, and a test using an action does not prove that it checks its result.

## Pull requests

`npm run flow:pr -- 12` reviews a pull request and leaves the report in `reports/pr/`. With `--head my-branch` it reviews a local branch before you open it.

- **Blocking:** types, lint, architecture, format, duplicates, fixed waits, credentials, private files or a red CI.
- **A person decides:** changes to rules, dependencies, CI or screenshots, and removed checks.
- **How far it went:** static, CI and local run, always on a specific commit.
- **It does not show the text of the errors**, only the file, the line and the rule: it could contain a credential.
- **It does not run the code of the pull request**, and checks it with the rules of the base branch, not with the ones it brings. With `--run` it does run its tests on your machine: use it only if you trust the author.

## TestFlow recordings

Export the flow as JSON from the Runner and save it in `recordings/`, which Git ignores because it may hold real data.

```bash
SITE=saucedemo npm run flow:plan -- recordings/my-flow.json --live
```

It says whether each step **exists**, is **doubtful** or is **new**. It writes nothing.

- `--live` replays the recording in a browser to check each locator. **It really performs the actions**: do not use it if they buy, delete or send something. Without that option it is less precise.
- Custom selects and keyboard shortcuts are not replayed with `--live`: the plan stops there and says so.

## Known limits

| Limit | Impact |
|---|---|
| The example sites are public | If one goes down, the CI turns red; the previous step points it out |
| Traces cannot be redacted | A test that types the password must carry `trace: 'off'` |
| Native apps do not run in the CI, which has no device | They have only run on an iPhone simulator and an Android emulator |
