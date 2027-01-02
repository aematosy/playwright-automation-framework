# Reports, stability and continuous integration

**English** · [Español](es/REPORTS_AND_CI.md)

What each run leaves behind, and how to launch it in GitHub Actions and Jenkins. Back to the [README](../README.md).

## Reports

Each run keeps everything in `reports/<date>_<site>/`: reports, screenshots, videos and traces. It never overwrites earlier runs, and several can run at the same time.

| I want to… | Command |
|---|---|
| See the saved runs | `npm run report:list` |
| Open the latest HTML report | `npm run report:html` |
| Open Allure (needs Java) | `npm run report:allure` |
| Find out which tests are unstable | `npm run report:flaky` |
| Group the errors of a run, with their evidence | `npm run report:failures` |
| See the state of the quality of every site | `npm run -s report:quality` |

**Allure** is generated as a single file that opens with a double click. Besides the results, it shows:

- **The cause of each failure:** environment, page that did not load, result other than expected, timeout, look, or a defect that seems to be fixed. Each failure counts under only one.
- **The trend** between runs, kept apart for each combination of sites.
- **The tests grouped** by application and feature, with their priority.

The cause is worked out from the error message: it is a hint, not a substitute for a diagnosis.

The folder also has `junit.xml`, `results.json` and `summary.md`, a text summary.

## Stability

A **flaky** test is one that only passes on a retry. Retries help diagnose it, but do not make it count as good:

- In CI there are 2 retries, and a flaky test fails the run.
- `summary.md` separates stable tests from flaky ones.
- `npm run report:flaky` compares the saved runs and finds the tests whose result changes.
- `npm run test:stability` repeats the suite 5 times in random order.

Cases already seen are in [known issues](KNOWN_ISSUES.md).

What the checks prove, and the known limits, are in the [test quality guide](QUALITY.md).

## Continuous integration

It works in **GitHub Actions** and in **[Jenkins](JENKINS.md)**. For any other CI, or to repeat it on your machine, `npm run test:ci` runs every site and merges the report.

The GitHub workflow runs on every push to `main`, on every pull request, every night, and by hand from the Actions tab, where you can choose a site and a filter.

| Job | What it does | If it fails |
|---|---|---|
| **Calidad** (quality) | Types, lint, architecture and duplicate locators, just once, and works out the test jobs | Code or configuration error |
| **`<site>` (`<project>`)** | API, Chromium, Firefox, WebKit, Android and iPhone, in parallel | The step tells the cause: the site does not answer, the browser was not installed, or a test failed |
| **Reporte unificado** (merged report) | Merges the results of every job | No test ran, or a problem while merging |
| **Historial nocturno** (nightly history) | On the nightly run, scheduled or by hand: saves the history and alerts | The history could not be read or saved, or the alert could not be sent |

- **A new site joins on its own** as soon as `tests/<site>/` has a `*.spec.ts`, with the browsers in its `BROWSERS`.
- **Reports:** the `reporte-unificado` artifact has the HTML and Allure of everything. The run summary shows the results per site and browser, and the slowest tests. Failed jobs also upload their evidence.
- **Your own credentials:** secrets with the site name in front, such as `SAUCEDEMO_APP_USERNAME` and `SAUCEDEMO_APP_PASSWORD`. Each job receives only those of its site.
- **Other secret variables:** one `SAUCEDEMO_DOTENV` secret with `KEY=value` lines.
- **Another environment:** chosen when launching by hand. The sites that have `env/<site>.<environment>.env` take part, and their secrets also carry the environment: `SAUCEDEMO_STAGING_APP_PASSWORD`.

### Nightly run

Every night at 07:17 UTC, all the sites of the automatic CI run. GitHub can delay it by several hours: on 27 December it started at 14:36 UTC.

- **History:** the run summary shows the last 14 nights, the new failures, the ones that continue, the unstable tests and the ones that take much longer than before. 90 nights are kept in the `historial-nocturno` artifact.
- **Alert:** a single issue labelled `ejecucion-nocturna`. It opens with the first problem, gets a comment only if the problems change, and closes when everything passes again. It also warns if a site did not get to run.
- **Launch it by hand:** in Actions, tick the nightly history box on `main` and leave the other fields empty. With a site, environment or filter nothing is saved, because it would look as if tests were missing.
- **Change the time:** the `cron` in [playwright.yml](../.github/workflows/playwright.yml), always in UTC.
- **Automatic pause:** in public repositories, GitHub disables scheduled runs after 60 days without activity. Re-enable them in Actions.
