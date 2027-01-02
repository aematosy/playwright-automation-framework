# Architecture and conventions

**English** · [Español](es/ARCHITECTURE.md)

How the code is organised and which rules are enforced automatically. Back to the [README](../README.md).

**The test says what is checked, the Page Object or service knows how to interact, and the fixture prepares what is needed.**

```mermaid
flowchart LR
  subgraph T["tests/site"]
    W["Web specs"]
    A["API specs"]
  end
  F["Site fixtures"]
  subgraph S["src/sites/site"]
    P["Pages and components"]
    V["Services and contracts"]
    D["Test data"]
  end
  C["src/core<br/>settings, session, redaction"]
  W --> F
  A --> F
  F --> P
  F --> V
  F --> D
  P --> C
  V --> C
```

Dependencies flow in one direction. `npm run lint` checks it, in CI too, and fails if:

- the core uses a site, or a site uses code from another one;
- a service or component uses pages, or a page calls the API;
- a test contains locators, uses another site or another test, or reads `process.env`;
- a file in `src/` or `tests/` falls outside these layers or is not `.ts`.

These rules cannot be switched off with comments. They live in `scripts/lint/architecture.mjs`, in plain sight.

## Folders

```text
env/                     One profile per site and, if needed, per environment
src/core/                Shared core
  env.ts                 Settings validated with zod
  BasePage.ts            Actions shown as steps in the reports
  BaseComponent.ts       Base for reusable components
  fixtures.ts            API client, native app and evidence of failures
  session.ts             Validity of saved sessions
  api.ts                 HTTP status and contract checks
  accessibility.ts       Accessibility checks with axe
  visual.ts              Comparison with reference screenshots
  faults.ts              Simulated server failures
  performance.ts         Load profiles and limits
  pageSpeed.ts           How fast a page appears and reacts
  native.ts              Android and iOS apps through Appium
  links.ts               Broken links and images
  locatorHints.ts        Similar elements when a locator finds nothing
  knownDefect.ts         Known defects, with a warning once they are fixed
  run.ts                 A folder of its own for each run
  redactReporter.ts      Hides credentials in the reports
  summaryReporter.ts     Summary that separates flaky tests
src/utils/               Unique data for each test
src/sites/<site>/        Pages, components, services, data and fixtures of each site
tests/<site>/            Web specs; API specs go in api/, load and page speed in performance/, apps in native/ and screenshots in capturas/
scripts/
  new-site.mjs           Site generator; new-page.mjs creates a Page Object from the real page
  record.mjs             Records a flow with the site's settings and session
  demo-server.mjs        Local API and page for the performance examples
  report.mjs             Queries on saved runs
  quality.mjs, usage.mjs State of the quality, and code that no test uses
  history.mjs            Nightly history; nightly-issue.mjs opens and closes the issue
  ci-matrix.mjs          CI jobs, worked out from tests/
  check-site.mjs         Checks that the site answers
  site-env.mjs           Reads a site's settings; ci-dotenv.mjs loads its secrets in CI
  lint/                  Architecture rules
  flow/                  Quality checks of the tests, and comparison of recordings
.claude/                 Agents, skills and rules per file type
playwright.config.ts     Browsers, reports and evidence; playwright.merge.config.ts merges the CI ones
.mcp.json                Playwright MCP servers for the agents
docs/                    Guides in English; in Spanish, in docs/es/
```

## Why Page Object Model and not Gherkin?

- The whole team is technical: Gherkin adds a layer (features and step definitions) without adding value.
- Playwright Test already offers fixtures, tags, steps, parallelism and reports; Cucumber loses or duplicates them.
- Page Objects and fixtures give strong typing and safe refactoring. Readable steps come from `test.step`.

## Conventions

- **Locators:** `getByRole`, then `getByLabel` or `getByPlaceholder`, and `getByTestId` when the role or name is not stable.
- **Paths:** without a leading slash (`./cart`, `orders/1`), so they also work under a subpath. The lint checks it; the `path` of a page may have one.
- **Assertions:** the ones that retry (`toHaveText`, `toHaveCount`, `expect.poll`), instead of reading a text and comparing it afterwards.
- **Cards and rows:** filtered by exact name.
- **Tags:** `@smoke`, `@critical`, `@regression`, `@negative` and [others](COMMANDS.md#tags). The lint rejects undeclared ones.
- **Language:** the README and the guides are in English and Spanish, and change together. Test titles, report steps and code comments are in Spanish.

Before pushing changes:

```bash
npm run typecheck && npm run lint && npm run flow:check
```

These are the checks of the CI quality job. If `SITE` is set in `.env`, `flow:check` only looks at that site; the CI checks them all. Once the branch is ready, `npm run flow:pr -- --head my-branch` reviews it before you open the PR.
