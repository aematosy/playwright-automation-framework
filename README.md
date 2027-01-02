<p align="center">
  <img src="docs/images/banner.png" alt="Playwright Automation Framework: Web, API and mobile testing with Playwright and TypeScript" width="100%">
</p>

<p align="center">
  <a href="https://github.com/aematosy/playwright-automation-framework/actions/workflows/playwright.yml"><img src="https://github.com/aematosy/playwright-automation-framework/actions/workflows/playwright.yml/badge.svg" alt="Test status"></a>
  <img src="https://img.shields.io/badge/Playwright-1.66-2EAD33?logo=playwright&logoColor=white" alt="Playwright 1.66">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6">
  <a href="https://aematosy.github.io/playwright-automation-framework/"><img src="https://img.shields.io/badge/Website-live-2EAD33" alt="Website"></a>
  <img src="https://img.shields.io/badge/Node.js-22.13%2B-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 22.13 or later">
</p>

<p align="center"><b>English</b> · <a href="README.es.md">Español</a></p>

One framework to test many applications: **Web**, **API**, **mobile**, **native apps** and **performance**, all in TypeScript and with the same reports. Each application brings its own pages, services, data and tests; the core is shared. Its **AI agents** explore the application in a real browser through the **Playwright MCP**, then write and review the tests of the plan you approve. And it does not stop at green: **it proves that your tests detect errors**.

<p align="center">
  <img src="docs/images/purchase.gif" alt="The same purchase test on desktop Chrome and on an emulated iPhone, with the line of code that runs at each step" width="100%">
  <br><sub>One test, unchanged, on desktop and on an emulated iPhone. Real screens, with the line of code that produces each one. The frames are decorative.</sub>
</p>

## Contents

1. [What you get](#what-you-get)
2. [Quick start](#quick-start)
3. [Running tests](#running-tests)
4. [Start your own project](#start-your-own-project): [Web](#web-project) · [API](#api-project) · [Mobile](#mobile-project) · [Native app](#native-app-project) · [Performance](#performance-tests)
5. [Architecture](#architecture)
6. [Test quality](#test-quality)
7. [AI agents](#ai-agents): [the team](#the-team) · [how to use them](#how-to-use-them) · [Playwright MCP](#playwright-mcp)
8. [Reports](#reports)
9. [Continuous integration](#continuous-integration)
10. [Example projects](#example-projects)
11. [Questions](#questions)
12. [All the guides](#all-the-guides)

## What you get

| | |
|---|---|
| **Web** | Chromium, Firefox and WebKit |
| **API** | Typed services and contracts, without a browser or combined with the Web |
| **Mobile** | Emulated Android and iPhone, with the same tests as the Web |
| **[Native apps](docs/TESTING.md#native-apps)** | Real Android and iOS apps, on an emulator, simulator or phone, with Appium |
| **[Performance](docs/TESTING.md#performance)** | Load, stress, spikes and endurance of an API, with limits that fail the test |
| **[Page speed](docs/TESTING.md#page-speed)** | How long a page takes to appear and react, with Google's Core Web Vitals |
| **[Broken links](docs/TESTING.md#broken-links)** | Links and images, on a page or a whole site |
| **[Accessibility](docs/TESTING.md#accessibility)** | WCAG A and AA with axe; warns you when a new problem appears |
| **[Visual regression](docs/TESTING.md#visual-regression)** | Compared with screenshots that a person approves |
| **[Server failures](docs/TESTING.md#server-failures)** | Errors, no network and slowness, simulated in the browser |
| **[Test quality](#test-quality)** | Removes the actions of a test one by one and expects it to fail |
| **[AI agents](#ai-agents)** | Ten specialists, with checks that do not rely on their word |
| **[Reports](#reports)** | HTML, Allure, JUnit and JSON, with the cause of each failure and its trend |
| **[Nightly run](docs/REPORTS_AND_CI.md#nightly-run)** | 90 nights of history, and an issue when something fails |
| **[Safe reports](docs/CONFIGURATION.md#what-is-hidden-in-the-reports-and-what-is-not)** | Passwords and access headers hidden |

## Quick start

You need Node 22.13+ or 24+.

```bash
git clone https://github.com/aematosy/playwright-automation-framework.git
cd playwright-automation-framework
npm ci
npx playwright install
cp .env.example .env
npm test
```

`npm test` runs the sample shop, [saucedemo](https://www.saucedemo.com), on five browsers and devices. Then open the report:

```bash
npm run report:html
```

`SITE`, in `.env`, says which application is tested. To use another one without editing the file, put it in front of the command: `SITE=restful-booker npm test`.

## Running tests

| I want to… | Command |
|---|---|
| Run the whole site | `npm test` |
| Do a quick check | `npm run test:smoke` |
| Run the full suite on Chromium | `npm run test:regression` |
| Use one browser | `npm run test:chromium`, `test:firefox` or `test:webkit` |
| Use emulated Android and iPhone | `npm run test:mobile` |
| Test an API | `SITE=restful-booker npm run test:api` |
| Measure performance and page speed | `SITE=demo-api npm run test:performance` |
| Test a native app | `npm run test:android` · `npm run test:ios` |
| Run one file, or one test by its line | `npx playwright test cart.spec.ts` · `login.spec.ts:21` |
| Filter by tag or name | `npx playwright test -g @critical` |
| Debug in interactive mode | `npm run test:ui` |
| Repeat only what failed | `npm run test:failed` |
| Look for unstable tests | `npm run test:stability` |
| Use another environment | `ENV=staging npm test` |
| Run every site, as in CI | `npm run test:ci` |

<p align="center">
  <img src="docs/images/terminal-web.png" alt="Terminal: 21 saucedemo tests passed on Chromium, Firefox, WebKit, Android and iPhone" width="85%">
  <br><sub>Real output, with shortened lines. Test titles are in Spanish.</sub>
</p>

Every option, with its risks, is in the [command guide](docs/COMMANDS.md).

## Start your own project

One command creates a working project. Choose the type:

| Type | Command | Creates |
|---|---|---|
| **Web** and mobile | `npm run new:site -- myshop https://myshop.com web` | Page, fixtures, settings and a test |
| **API** | `npm run new:site -- myapi https://api.myshop.com api` | Service, fixtures, settings and a test, without a browser |
| **Web + API** | `npm run new:site -- myapp https://myapp.com full` | Both, to combine them in the same test |

The core, the Playwright config and the CI workflow are not touched, and the CI picks up the new site on its own.

### Web project

**1. Create it and check that it runs:**

```bash
npm run new:site -- myshop https://myshop.com web
SITE=myshop npx playwright test
```

**2. Describe the page.** This opens the real one and writes a Page Object with the locators that work on it:

```bash
SITE=myshop npm run new:page -- Cart /cart
```

Keep the ones you need and add the actions. The Page Object, in `src/sites/myshop/pages/`, knows *how* to interact:

```typescript
export class CartPage extends BasePage {
  readonly path = '/cart';
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.getByRole('heading', { name: 'Your cart' });
  }

  async checkout(): Promise<void> {
    await this.step('Go to checkout', () => this.page.getByRole('button', { name: 'Checkout' }).click());
  }
}
```

**3. Register it** in `src/sites/myshop/fixtures.ts`, so that tests receive it ready to use.

**4. Write the test** in `tests/myshop/`. The test says *what* is checked. This one is from saucedemo:

```typescript
test('el carrito refleja los productos agregados', async ({ inventoryPage, cartPage, products }) => {
  const chosen = [products[0].name, products[2].name];
  await inventoryPage.open();
  await inventoryPage.addMany(chosen);
  await inventoryPage.header.openCart();
  await cartPage.expectItems(chosen);
});
```

Prefer to start by clicking? `SITE=myshop npm run record` records what you do, and `/write-test` turns it into a clean test.

**5. If it needs a login,** follow [these three files](docs/CONFIGURATION.md#add-a-login): the session is saved once and reused by every test.

### API project

**1. Create it and check that it runs:**

```bash
npm run new:site -- myapi https://api.myshop.com api
SITE=myapi npm run test:api
```

**2. Add one method per endpoint** in `src/sites/myapi/api/`, and the contract of each response with zod in `models.ts`:

```typescript
export class OrdersService {
  constructor(private readonly request: APIRequestContext) {}

  get(id: number): Promise<APIResponse> {
    return this.request.get(`orders/${id}`);
  }
}
```

**3. Write the test** in `tests/myapi/api/`: status, contract and data. This one is from restful-booker, and its fixture deletes the booking at the end:

```typescript
test('crear una reserva la deja disponible', async ({ createBooking, anonymousBookings }) => {
  const data = buildBooking();
  const created = await createBooking(data);

  const response = await anonymousBookings.get(created.bookingid);
  await expectStatus(response, 200);
  expect(await parseBody(response, bookingSchema)).toEqual(data);
});
```

<p align="center">
  <img src="docs/images/terminal-api.png" alt="Terminal: 16 restful-booker API tests passed" width="85%">
  <br><sub>Real output, with shortened lines.</sub>
</p>

More about [layers, tokens and clean-up](docs/TESTING.md#api).

### Mobile project

There is nothing extra to write: a Web project already runs on both phones.

<p align="center">
  <img src="docs/images/mobile.gif" alt="The same purchase on an emulated Pixel 7 and iPhone 15" width="80%">
</p>

```bash
SITE=myshop npm run test:mobile
```

In `env/myshop.env` you decide the devices and how much is repeated on them:

```bash
MOBILE_DEVICE=Pixel 7
IPHONE_DEVICE=iPhone 15
# Only @smoke by default; a dot means the whole suite
MOBILE_GREP=.
```

The phones are **emulated**: real screen size, touch and browser engine, but they do not replace a physical phone. [More about mobile](docs/TESTING.md#mobile).

### Native app project

For an app from a store, not a website. It needs [Appium, and Android Studio or Xcode](docs/TESTING.md#native-apps). Say where the app is in `env/myshop.env`:

```bash
ANDROID_APP=./apps/myshop.apk
IOS_APP=./apps/MyShop.app
```

Write the screens like pages, and the tests in `tests/myshop/native/`. The same test runs on both systems:

```typescript
test('muestra la version del sistema', async ({ aboutScreen }) => {
  await aboutScreen.openFromHome();
  expect(await aboutScreen.systemVersion()).toMatch(/\d+/);
});
```

```bash
SITE=device-settings npm run test:android
```

### Performance tests

They live in `tests/<site>/performance/` and answer two questions.

**Does the API cope with many users?** Choose how much load to send and the limits it must meet:

```typescript
test('carga: el catalogo responde a tiempo', async () => {
  const result = await runLoad(PROFILES.load, { path: 'products' });
  await expectWithin(result, { p95: 300, errorRate: 1, minPerSecond: 100 });
});
```

**Is the page fast for one user?** Say how to open it and, if you want, what to click:

```typescript
test('se muestra y reacciona rapido', async ({ page, shopPage }) => {
  const speed = await measureSpeed(page, {
    open: () => shopPage.open(),
    interact: () => shopPage.addToCart('Product 7'),
  });
  await expectFast(speed, { ...GOOD_SPEED, ...GOOD_INTERACTION });
});
```

Try both with the local example included:

```bash
SITE=demo-api npm run test:performance
```

<p align="center">
  <img src="docs/images/performance.png" alt="Load: about 43,000 requests per second with 20, 50 and 100 connections and no errors. Page speed: LCP and FCP of 176 ms and CLS of 0, within their limits" width="100%">
  <br><sub>Real measurements of the local example. Yours will depend on your computer.</sub>
</p>

Load is only sent to your own machine, unless you [authorise another server](docs/TESTING.md#performance) by name.

## Architecture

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

```text
env/               Settings of each site and environment
src/
  core/            Shared core: settings, base page, sessions, contracts, accessibility, redaction
  sites/<site>/    Pages, components, API services, data and fixtures of each application
  utils/           Unique data for each test
tests/<site>/      Web tests; API tests go in api/
scripts/           Site generator, reports, CI matrix and quality checks
.claude/           AI agents, skills and rules
.mcp.json          Playwright MCP servers
docs/              Guides; in Spanish, in docs/es/
```

- **Dependencies flow in one direction.** The lint fails if a test contains locators, a site uses code from another one or a page calls the API.
- **Each test stands alone:** its own data and session, no fixed order, in parallel.
- **No fixed waits:** checks retry until the condition is met.

[Every layer, file and convention](docs/ARCHITECTURE.md).

## Test quality

**A green test is not always a good test.** It may check nothing, or pass only by chance. Two commands find out before anyone trusts it:

<p align="center">
  <img src="docs/images/quality.png" alt="Four checks: clean code, a checked result, three runs in a row and failing without each action. Below, flow:mutate removes 8 actions from a test and all 8 are detected" width="100%">
  <br><sub><code>flow:mutate</code> on the purchase test. Real output, shortened and in Spanish.</sub>
</p>

| Command | What it proves |
|---|---|
| `npm run flow:verify -- <file.spec.ts>` | The test is clean, checks something and passes three times in a row |
| `npm run flow:mutate -- <file.spec.ts>` | If one of its actions is removed, the test fails |
| `npm run flow:check` | No locator is repeated across pages |
| `npm run flow:pr -- 12` | A pull request meets the rules |

[How each check works, and what it cannot see](docs/QUALITY.md).

## AI agents

Ask for what you need in [Claude Code](https://claude.com/claude-code), in your own language. The agents explore the real application, design the plan, write the tests and prove that they work. **You approve the plan, once.**

```text
/autopilot Test the cart and the checkout of saucedemo
```

<p align="center">
  <img src="docs/images/agents.png" alt="The process: explorer looks for defects, test-planner designs the plan, you approve it, test-writer writes the tests and test-reviewer approves or rejects. Below, flow:mutate removes 8 actions from a test and all 8 are detected" width="100%">
  <br><sub>Before the review, <code>flow:mutate</code> removes each action it can and expects the test to fail. Real output, shortened and in Spanish.</sub>
</p>

### The team

| Agent | What it does | What it never does |
|---|---|---|
| **orchestrator** | Splits a large goal, gives each part to the right agent and accepts only proven results | Write code |
| **explorer** | Walks the application like an expert tester, looks for defects and returns them with evidence | Write tests |
| **test-planner** | Decides what to test, with priorities and expected results, without repeating what is covered | Write code |
| **test-writer** | Writes the Web and API tests of the approved plan, and fixes what the review finds | Approve its own work |
| **flow-importer** | Turns a TestFlow Recorder recording into a test that reuses the existing pages | Change existing tests |
| **test-reviewer** | Breaks things on purpose to prove that the tests notice, then approves or rejects | Fix anything |
| **failure-analyst** | Finds out why a test fails or is unstable: application, locator, test, environment or data | Change code |
| **test-healer** | Repairs locators broken by an interface change | Change what a test checks |
| **framework-engineer** | Adds sites, fixtures, settings, scripts and CI | Write business tests |
| **qa-lead** | Reports coverage, trends and known defects, and proposes what to do first | Run tests |

### How to use them

Open Claude Code in the project folder and type a command, or just describe what you want.

| I want to… | Type |
|---|---|
| Go from an address to reviewed tests | `/autopilot https://myshop.com` |
| Hunt for bugs without writing tests | `/explore-app the checkout of saucedemo` |
| Decide what to test | `/plan-tests the login of orangehrm` |
| Create the tests of a feature, from start to finish | `/create-tests the product filter of saucedemo` |
| Write cases that are already defined | `/write-test the cart keeps its products after reloading` |
| Turn a recording into a test | `/import-flow recordings/my-flow.json` |
| Know why a test fails | `/diagnose-failure cart.spec.ts` |
| Repair tests after a redesign | `/heal-tests` |
| Review tests, or a pull request | `/review-tests` · `/review-pr 12` |
| Add an application or extend the framework | `/engineer-framework add the site myshop, https://myshop.com` |
| Know how the tests are doing | `/quality-status` |
| Handle a goal with several parts | `/orchestrate fix the red tests and cover the returns page` |

### Playwright MCP

The [Model Context Protocol](https://modelcontextprotocol.io) gives the agents a real browser. The project includes two servers, in [.mcp.json](.mcp.json), which use the Playwright already installed:

| Server | What the agents do with it |
|---|---|
| **`playwright`** | Open any address, click, type, read the page and its requests, and simulate server errors, no network or an expired session |
| **`playwright-test`** | Start from the point where a test ends, already signed in; run tests; and stop a failing one at its error with the page open |

**Switch them on, once:**

1. Open a terminal in the project and run `claude`.
2. Accept `playwright` and `playwright-test` when it asks about the new MCP servers.
3. Type `/mcp`: both must appear as connected.

`playwright-test` works with one site: the one in `SITE`. To choose it when opening Claude Code:

```bash
SITE=saucedemo claude
```

The agents' work goes through the same [quality checks](#test-quality) as any other test.

[Approval of plans, repairs, PR reviews and recordings in detail](docs/AGENTS.md).

## Reports

<p align="center">
  <img src="docs/images/report-allure.png" alt="Allure report from CI: 189 tests passed, per browser and device, with their trend" width="100%">
  <br><sub>Allure: results per browser and device, causes of failure and trend</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/report-html.png" alt="Merged HTML report from CI with 193 passed runs"></td>
    <td width="50%"><img src="docs/images/report-detail.png" alt="Detail of a purchase with its steps"></td>
  </tr>
  <tr>
    <td align="center"><sub>Every application in a single HTML</sub></td>
    <td align="center"><sub>Readable steps for each test</sub></td>
  </tr>
</table>

Each run keeps its reports in its own folder inside `reports/`. If a test fails, it also keeps a screenshot, a video and a trace. **If a locator finds nothing, the report suggests the most similar elements on the page.** The test stays red: a change in the interface may be a defect, and hiding it would be worse than failing.

| I want to… | Command |
|---|---|
| Open the latest HTML report | `npm run report:html` |
| Open Allure (needs Java) | `npm run report:allure` |
| See the saved runs | `npm run report:list` |
| Find unstable tests | `npm run report:flaky` |
| See the quality of every site | `npm run -s report:quality` |

[More about reports and stability](docs/REPORTS_AND_CI.md).

## Continuous integration

- **GitHub Actions:** on every push, on every pull request and every night, with each browser and device in parallel and a merged report.
- **Jenkins:** the same tests in Docker, with JUnit and Allure. [Set it up](docs/JENKINS.md).
- **Strict about instability:** a test that only passes on a retry fails the run.
- **Nightly:** compares with previous nights and opens an issue when something breaks.

[Jobs, secrets and environments](docs/REPORTS_AND_CI.md#continuous-integration).

## Example projects

Each one has a different purpose:

| Site | What it shows | Tests | In CI |
|---|---|---|---|
| [saucedemo](https://www.saucedemo.com) | Shop: login, catalogue, cart and checkout on three browsers and two phones, accessibility and visual regression | 29 | Always |
| [restful-booker](https://restful-booker.herokuapp.com/apidoc) | API: authentication, create, read, update and delete, with their negative cases | 16 | Always |
| [the-internet](https://the-internet.herokuapp.com) | Dialogs, iframes, tabs, uploads, tables, asynchronous content and broken links | 31 | Always |
| [orangehrm](https://opensource-demo.orangehrmlive.com) | Human resources: Web and API combined, permissions, server failures and known defects | 64 | By hand |
| [toolshop](https://practicesoftwaretesting.com) | Shop with separate Web and API: permissions, catalogue, cart, checkout, favourites and known defects | 36 | By hand |
| [demo-api](scripts/demo-server.mjs) | Performance: load on a local API, and the speed of a local page | 8 | Always |
| [device-settings](tests/device-settings) | Native app: the Settings of Android and iOS | 1 | No, it needs an emulator |

These are the distinct tests on 1 January 2027; saucedemo runs 133 because it repeats them on each browser. orangehrm and toolshop are shared demos that change or reset, so they are launched by hand.

## Questions

<details>
<summary><b>Is it free?</b></summary>

Yes, the framework and every library it uses.
</details>

<details>
<summary><b>Does it work on Windows, macOS and Linux?</b></summary>

Yes. iOS apps are the exception: they need a Mac, because Apple only offers Xcode there.
</details>

<details>
<summary><b>Why not Gherkin?</b></summary>

It adds a layer of files to maintain, and the reports already show readable steps. [The full reasoning](docs/ARCHITECTURE.md#why-page-object-model-and-not-gherkin).
</details>

<details>
<summary><b>Why does a broken locator not repair itself?</b></summary>

Because the test would pass and nobody would know that the page changed. Here the report suggests the new locator, and you decide.
</details>

<details>
<summary><b>I get a certificate error. What do I do?</b></summary>

It is usually the proxy of your company. Set `IGNORE_HTTPS_ERRORS=true` in your `.env`, only if it happens to you.
</details>

<details>
<summary><b>I found a bug or I have an idea</b></summary>

Open an [issue](https://github.com/aematosy/playwright-automation-framework/issues) or a pull request. Before sending it, run `npm run typecheck && npm run lint && npm run flow:check`.
</details>

## All the guides

| Guide | Contents |
|---|---|
| [Architecture and conventions](docs/ARCHITECTURE.md) | Layers, folders, locators and tags |
| [Types of test](docs/TESTING.md) | API, mobile, native apps, performance, page speed, links, accessibility, visual regression and server failures |
| [Test quality](docs/QUALITY.md) | Checks on the tests, pull requests, recordings and known limits |
| [AI agents](docs/AGENTS.md) | Approved plans, repairs, reviews and tools |
| [Sites and settings](docs/CONFIGURATION.md) | Add an application, login, variables and hidden data |
| [Reports and CI](docs/REPORTS_AND_CI.md) | Evidence, stability, GitHub Actions and nightly run |
| [Jenkins](docs/JENKINS.md) | Installation and use |
| [Commands](docs/COMMANDS.md) | Every option, with its risks |
| [Known issues](docs/KNOWN_ISSUES.md) | Limits of the example sites |

## License

[ISC](LICENSE): you may use, modify and distribute the code, also commercially, as long as you keep the copyright notice.

Independent project. Playwright and its logo belong to Microsoft.
