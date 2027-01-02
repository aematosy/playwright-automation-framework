# Command guide

**English** · [Español](es/COMMANDS.md)

Playwright 1.66.1 commands, grouped in eight categories. There is no custom CLI: Playwright's own and the `package.json` scripts are used. Back to the [README](../README.md).

**The Tested column:** `R` = run in this project; `H` = only checked in the CLI help (it opens windows, installs software or needs Git).

**Passing options to an npm script:** they go after `--`.

```bash
npm run test:chromium -- --grep @negative --workers=2
```

**Choosing site and environment:** `SITE` is mandatory. Set it in `.env` or put it in front of any test command, just like `ENV`.

```bash
SITE=restful-booker npx playwright test --project=api
```

## Three rules to avoid leaking credentials or losing reports

1. **Use `--add-reporter`, not `--reporter`.** `--reporter` replaces the reporters in the config, including the one that hides the password.
2. **`--trace on` overrides the `trace: 'off'` of the `api` project:** the trace will store the token and the credentials. Do not share that file. The saucedemo login tests are not affected.
3. **Each run keeps its reports and evidence in `reports/<RUN_ID>/`** and does not overwrite earlier ones, or another one in progress. `blob-report/`, on the other hand, is emptied on each run. `--list` creates nothing.

## 1. Setup

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| Install dependencies | `npm ci` | | Node 22.13+ or 24+ | Deletes and recreates `node_modules` | H |
| Install browsers | `npm run setup:browsers` | `--force`, `--only-shell` | Network | Removes browsers no installation uses, unless you add `--no-remove` | H |
| Install just one | `npx playwright install chromium` | `firefox`, `webkit` | Network | The other projects will fail. Chromium is always needed on sites with a previous login | H |
| See what would be installed | `npm run setup:check` | | | Does not say whether it is already installed | R |
| See what is installed | `npx playwright install --list` | | | Includes other projects on the machine | R |
| System dependencies | `npx playwright install-deps` | `--dry-run` | Administrator | Changes the system; meant for Linux and CI | H |
| Browsers and dependencies | `npx playwright install --with-deps` | | Administrator | Same as above; it is what the CI uses | H |

## 2. Run

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| All the tests of the site | `npm test` | All those of `test` | Browsers and network | Runs the projects in `BROWSERS`, 5 by default | R |
| All the sites, as in CI | `npm run test:ci` | Site, environment and filter: `-- saucedemo "" @smoke` | Network | Merges the report in `reports/`. With `CI=true`: 2 retries, and a flaky test counts as a failure | R |
| One browser | `npm run test:chromium` | `test:firefox`, `test:webkit`, `test:mobile` | | `test:mobile` uses the `mobile` (Android) and `iphone` projects. They run only `@smoke`, unless `MOBILE_GREP` changes it, as in saucedemo | R |
| API tests | `SITE=restful-booker npm run test:api` | `--workers` | A site with `tests/<site>/api/` | This example creates and deletes data in a public API | R |
| Performance tests | `SITE=demo-api npm run test:performance` | `-g`, `SOAK_SECONDS` | A site with `tests/<site>/performance/` | Only sends load to this machine, unless `PERFORMANCE_HOSTS` names another server | R |
| Native Android app | `SITE=device-settings npm run test:android` | `ANDROID_DEVICE=<emulator>` | [Appium and Android Studio](TESTING.md#native-apps) | The example expects the phone in English | R |
| Native iOS app | `SITE=device-settings npm run test:ios` | `IOS_DEVICE`, `IOS_VERSION` | [Appium and Xcode](TESTING.md#native-apps) | The first run can take several minutes | R |
| One file | `npx playwright test cart.spec.ts` | `--project` | | It is a regular expression on the path | R |
| One folder | `npx playwright test tests/saucedemo/shop` | `--project` | | | R |
| One test by line | `npx playwright test login.spec.ts:21` | `--project` | | The line changes when you edit | R |
| Watch the browser | `npm run test:headed` | `--workers=1` | Screen | Slower | H |
| Another environment | `ENV=staging npm test` | `SITE` | `env/<site>.staging.env` | Fails if the file does not exist | R |

## 3. Debug

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| Interactive mode | `npm run test:ui` | `--ui-port`, `--ui-host` | Screen | With `--ui-host=0.0.0.0` it is exposed to the network | H |
| Step-by-step inspector | `npm run test:debug -- login.spec.ts:21` | | Screen | One worker and no timeout | H |
| Debug from the terminal | `npx playwright test cart.spec.ts --debug=cli` | | `playwright-cli` | The test stays paused until you connect | R |
| Always record a trace | `npx playwright test cart.spec.ts --trace on` | `retain-on-failure`, `on-first-retry` | | See rule 2 | R |
| Open a trace | `npm run report:trace -- reports/<RUN_ID>/evidencias/<folder>/trace.zip` | `--port` | Screen | | H |
| Read a trace in the terminal | `npx playwright trace open <trace.zip>` | Then `trace actions`, `trace errors`, `trace requests`, `trace close` | | Extracts files until `trace close` | R |

## 4. Filter

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| By tag | `npm run test:smoke` | `test:critical`, `test:regression` | | Chromium only | R |
| By name or tag | `npx playwright test -g "@negative"` | `--project` | | Regular expression | R |
| One tag or another | `npx playwright test -g "@smoke\|@negative"` | | Quotes | In the terminal, type `\|` without the backslash | R |
| Two tags at once | `npx playwright test -g "(?=.*@auth)(?=.*@negative)"` | | Quotes | | R |
| Exclude | `npx playwright test --grep-invert @negative` | Combines with `-g` | | | R |
| Repeat the failed ones | `npm run test:failed` | `--project` | An earlier run with failures | Uses only the last run of the same site and environment | R |
| List without running | `npm run test:list` | `-g`, `--project` | | | R |
| Only changed files | `npx playwright test --only-changed` | A branch: `--only-changed=main` | Git repository | Only detects changes against the given branch or commit | R |
| Forbid `test.only` | `npx playwright test --forbid-only` | | | On by default in CI | R |

## 5. Scale

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| Number of workers | `npx playwright test --workers=4` | Percentage: `50%` | Enough CPU | Too many workers cause failures due to slowness | R |
| Full parallelism | `npx playwright test --fully-parallel` | | | Already on in the config | H |
| Split the suite | `npx playwright test --shard=1/2 --add-reporter=blob` | | | Each part deletes the previous `blob-report/` on that machine | R |
| Look for instability | `npm run test:stability` | `--repeat-each`, `--shuffle=<seed>` | | 5 times more load on the site | R |
| Retry | `npx playwright test --retries=2` | | | Does not fix the cause; in CI it is already 2 | R |
| Prove that a spec detects errors | `SITE=saucedemo npm run flow:mutate -- tests/saucedemo/shop/cart.spec.ts` | `-g <title>` | Network | Checks that the test passes and repeats it without one of its actions each time, in a disposable copy. It lists those it cannot remove because the test uses what they return, and then gives `PARCIAL`, common in API; if it cannot remove any, `NO VERIFICADO`. Do not use it outside demos if the actions buy or send something. It does not check the expected values | R |
| Fail if there are flaky tests | `npx playwright test --retries=1 --fail-on-flaky-tests` | | Retries on | Locally, without this option, a flaky test ends in success. In CI it is already on | R |
| Stop at the first failure | `npx playwright test -x` | `--max-failures=3` | | The rest does not run | R |

## 6. Report

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| See the saved runs | `npm run report:list` | | | They pile up: delete them by hand when you no longer need them | R |
| Open the HTML report | `npm run report:html` | A specific one: `-- <RUN_ID>` | An earlier run | | R |
| Generate Allure | `npm run report:allure:generate` | `-- <RUN_ID>`; `report:allure` also opens it; `ALLURE_HISTORY` changes the trend folder | Java | A single file, no server. The trend is kept in `reports/.tendencia/` | R |
| See unstable tests | `npm run report:flaky` | | Several saved runs | Compares only what is in `reports/` | R |
| See the state of the quality | `npm run -s report:quality` | A site: `-- saucedemo`; `--offline`; `--history <folder>` | `gh` signed in, for the history and the CI | Runs no tests. Offline, it marks that part as NO VERIFICADO | R |
| Name the run | `RUN_ID=release-1 npm test` | | | Fails if that name already exists | R |
| Add a format | `npx playwright test --add-reporter=blob` | `dot`, `github`, `perfetto` | | See rule 1 | R |
| Merge the parts of a suite | `npm run report:merge -- parts` | | All the `.zip` files in that folder | Creates a new run ending in `_unido`, with HTML, JUnit, JSON, summary and the Allure data. Fails if there are no tests | R |

Suite split on a single machine, saving each part before launching the next:

```bash
npx playwright test --shard=1/2 --add-reporter=blob && mkdir -p parts && cp blob-report/*.zip parts/
```

```bash
npx playwright test --shard=2/2 --add-reporter=blob && cp blob-report/*.zip parts/
```

```bash
npm run report:merge -- parts
```

## 7. Config

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| Another config file | `npx playwright test -c playwright.config.ts` | | | | H |
| Limit per test | `npx playwright test --timeout=60000` | | | Do not raise it to hide synchronisation problems | R |
| Limit for the whole suite | `npx playwright test --global-timeout=300000` | | | Pending tests do not run | R |
| Skip the previous login | `npx playwright test --no-deps` | `--project` | | saucedemo signs in only if needed | R |
| Artifacts folder | `npx playwright test --output=other-folder` | | | It is not in `.gitignore` | R |
| Update the local screenshots | `npx playwright test -g @visual --project=chromium -u` | `changed`, `missing`, `all` | `VISUAL=true` | Only valid on your machine. The real ones are [generated in CI](TESTING.md#visual-regression) | R |

Permanent settings go in `env/<site>.env`; [.env.example](../.env.example) explains every variable. With `CI=true`, 4 workers and 2 retries are used, unless `WORKERS` and `RETRIES` change it, `test.only` is forbidden and a flaky test fails the run.

## 8. Tools

The `flow:*` and `report:failures` commands are in the [test quality guide](QUALITY.md).

| Purpose | Command | Options | Requirements | Risks and limits | Tested |
|---|---|---|---|---|---|
| Record a flow | `SITE=saucedemo npm run record` | A page: `-- /cart.html` | Screen | Signed in if there is a saved session. Saves to `recordings/`, which Git ignores: what you type is in plain text, passwords included | H |
| Create a Page Object from the real page | `SITE=saucedemo npm run new:page -- Cart /cart.html` | | Network | Proposes only reliable locators, says which ones already exist and never overwrites. The actions are yours to write | R |
| Create a site | `npm run new:site -- myapp https://myapp.com` | `api`, `full` (Web and API) | | Without an option, only the Web part is generated | R |
| Check the code | `npm run typecheck && npm run lint` | | | | R |
| Clear caches | `npx playwright clear-cache` | `-c` | | Does not delete browsers or reports | H |
| Delete evidence | `npm run clean` | | | **Irreversible:** deletes all the reports and sessions | H |
| Help | `npx playwright test --help` | | | | R |

## Tags

Every test carries `@regression`. `npm run lint` rejects tags that are not in the list in `eslint.config.mjs`.

| Tag | When to use it |
|---|---|
| `@smoke` | Quick check that the application responds |
| `@critical` | Its failure blocks a release |
| `@regression` | Whole suite |
| `@negative` | Invalid input and rejected access |
| `@e2e` | Full user flow |
| `@a11y` | Accessibility |
| `@visual` | Look compared with a screenshot; runs only in CI and with Chromium |
| `@links` | Broken links and images |
| `@performance` | Load and page speed, with limits |
| `@native` | Android or iOS app |
| `@api` | No browser |
| `@integration` | Combined Web and API flow (reserved) |
| `@auth`, `@shop` | Functional domain |

To count the tests with a tag: `npm run test:list -- -g @smoke`.

Tags select tests; they do not describe their result. A known defect is marked with `knownDefect()` (`src/core/knownDefect.ts`), not with a tag.
