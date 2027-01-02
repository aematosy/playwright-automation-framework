# Types of test

**English** · [Español](es/TESTING.md)

API, emulated mobile, native apps, performance, page speed, broken links, accessibility, visual regression and server failures. Back to the [README](../README.md).

## API

The specs in `tests/<site>/api/` run in the `api` project, without a browser.

| Layer | Location | Responsibility |
|---|---|---|
| Services | `src/sites/<site>/api/*Service.ts` | One method per endpoint; they return the response without validating it |
| Contracts | `src/sites/<site>/api/models.ts` | zod schemas, from which the types are derived |
| Data | `src/sites/<site>/data/` | Valid data, unique to each test |
| Fixtures | `src/sites/<site>/fixtures.ts` | One token per worker and automatic deletion of what was created |
| Tests | `tests/<site>/api/` | Status, contract and data comparison |

`API_URL` is optional: without it, `BASE_URL` is used. The `apiRequest` fixture also gives a Web test access to the API, to prepare data or check results. Known defects, in an API or a page, are marked with `knownDefect()`, and the test warns you once they are fixed. [orangehrm](../tests/orangehrm) is the example that combines Web and API.

## Mobile

The desktop tests also run on an emulated Android phone and iPhone, without writing them again:

| Project | Default device | Engine | Change it with |
|---|---|---|---|
| `mobile` | Pixel 7 | Chromium | `MOBILE_DEVICE` |
| `iphone` | iPhone 15 | WebKit | `IPHONE_DEVICE` |

```bash
SITE=saucedemo npm run test:mobile
SITE=saucedemo IPHONE_DEVICE="iPhone 14 Pro Max" npx playwright test --project=iphone
```

- **Devices:** any name from Playwright's [device list](https://playwright.dev/docs/emulation#devices). If the name does not exist, the run stops and says so.
- **Which tests are repeated:** only `@smoke` by default. With `MOBILE_GREP=.`, as in saucedemo, the whole suite.
- **On by default:** to leave mobile out of a site, list only the browsers you want in its `BROWSERS`.
- **What is emulated:** screen size and density, touch, browser identification and engine. **It is not a real phone:** it does not measure its performance. For apps from a store, see [native apps](#native-apps).
- **Different heights:** the iPhone page is shorter than the Pixel's because Playwright leaves out the space taken by Safari's bars.

## Native apps

Real Android and iOS apps, on an emulator, a simulator or a phone, through [Appium](https://appium.io). The tests use the same runner, fixtures and reports as the rest, and live in `tests/<site>/native/`.

**What you need, once:** Node 22.23.4+, 24.22.1+ or 26.12.1+, which the Appium client asks for; Android Studio for Android, Xcode on a Mac for iOS, and Appium with its drivers:

```bash
npm install --global appium
```

```bash
appium driver install uiautomator2
```

```bash
appium driver install xcuitest
```

**Settings**, in `env/<site>.env` or `.env`:

| Variable | Value |
|---|---|
| `ANDROID_APP`, `IOS_APP` | Path or address of the `.apk` or `.app`, or the identifier of an installed app, such as `com.android.settings` |
| `ANDROID_DEVICE` | Name of the emulator to start. Without it, the one already running is used |
| `IOS_DEVICE`, `IOS_VERSION` | Name of the simulator, and its iOS version if Xcode is newer than it |
| `APPIUM_URL` | Appium server. By default `http://127.0.0.1:4723`, which starts on its own if it is not running |
| `NATIVE_CAPABILITIES` | Any other [Appium capability](https://appium.io/docs/en/latest/guides/caps/), as JSON |

```bash
SITE=device-settings npm run test:android
```

```bash
SITE=device-settings IOS_DEVICE="iPhone 18 Pro" npm run test:ios
```

**Write a screen** in `src/sites/<site>/pages/`, like a page, but it receives `app`:

```ts
export class LoginScreen {
  constructor(private readonly app: NativeApp) {}

  async login(user: string, password: string): Promise<void> {
    await this.app.getById('username').fill(user);
    await this.app.getById('password').fill(password, { secret: true });
    await this.app.getByText('Sign in').tap();
  }
}
```

- **Every action waits** for its element, as Playwright does, and appears as a step in the report. `scrollTo()` scrolls down until it is visible.
- **Locators:** `getById` uses the accessibility identifier, the same on both systems and in any language. Then `getByText`. `find` accepts a different Appium locator for each system.
- **Each test restarts the app.** If it fails, the report keeps the screen and the list of its elements.
- **One device per system:** the tests of each one run in order. Android and iOS can run at the same time.
- **Never in CI by default:** they need an emulator. [device-settings](../tests/device-settings) is the example; it uses the Settings app of each system, so there is nothing to download.

## Performance

Load tests against an API, with [autocannon](https://github.com/mcollina/autocannon), written in TypeScript like the others. They live in `tests/<site>/performance/`.

```ts
test('the catalogue answers in time', async () => {
  const result = await runLoad(PROFILES.load, { path: 'products' });
  await expectWithin(result, { p95: 300, errorRate: 1, minPerSecond: 100 });
});
```

| Profile | What it answers |
|---|---|
| `load` | Does it cope with normal use? |
| `stress` | Where does it start to degrade? Up to 100 connections, in steps |
| `spike` | Does it recover after a sudden peak? |
| `soak` | Does it get worse over time? 30 seconds; change it with `SOAK_SECONDS` |

A profile is just a list of `{ connections, seconds }`: write your own if none suits you.

```bash
SITE=demo-api npm run test:performance
```

- **What counts as an error:** another status code, a cut connection and a request that never gets an answer. If a whole stage gets no answers, the error rate is 100 %.
- **Run it on its own:** other tests at the same time would distort the times. `test:performance`, `test:ci` and GitHub Actions already do.
- **Known limit:** a Node server with `maxRequestsPerSocket` shows many 503 errors, because the load tool keeps using a connection that the server has announced it will close. Answers with no length that end by closing the connection also count as errors. And a server that announces the close but never does it can leave the test with almost no requests and no errors: set `minPerSecond` to notice.
- **It only sends load to your own machine.** Any other server needs its name in `PERFORMANCE_HOSTS`, and the permission of whoever runs it: a load test can take a system down.
- **Limits:** `p95` and `p99` in milliseconds (the time within which 95 % or 99 % of the answers arrive), `errorRate` in per cent and `minPerSecond`. All those exceeded appear in the same failure. Take them from the requirements of your application, not from what it measures today.
- **In the report:** a table with each stage, including the slowest answer. Look at it too: a short freeze barely moves the percentiles, because each connection only waits once.
- **One at a time:** they run alone, without retries, so that other tests do not distort the figures.
- **Scope:** the load comes from a single machine and is HTTP only. It is good for comparing versions and finding limits, not for simulating hundreds of thousands of users. For what one user sees in the browser, use [page speed](#page-speed).
- **Your own application, started on its own:** `WEB_SERVER=npm start` in `env/<site>.env` makes Playwright start it and wait for `BASE_URL`. [demo-api](../env/demo-api.env) does it.

## Page speed

How long a page takes to appear and to react for one user, in a real browser. Nothing else to install. These tests also live in `tests/<site>/performance/`:

```ts
test('the shop is fast', async ({ page, shopPage }) => {
  const speed = await measureSpeed(page, {
    open: () => shopPage.open(),
    interact: () => shopPage.addToCart('Product 7'),
  });
  await expectFast(speed, { ...GOOD_SPEED, ...GOOD_INTERACTION });
});
```

| Metric | What it answers | `GOOD_SPEED` |
|---|---|---|
| `ttfb` | How long does the server take to start answering? | 800 ms |
| `fcp` | When does the first text or image appear? | 1,800 ms |
| `lcp` | When does the page look loaded? | 2,500 ms |
| `cls` | How much does the content move while it loads? | 0.1 |
| `inp` | How long does the screen take to react to a click or a key? | 200 ms, in `GOOD_INTERACTION` |

These are the limits that Google [considers good](https://web.dev/articles/vitals). Use your own by passing an object: `{ lcp: 1500 }`.

- **Several loads, without cache or service workers:** five by default, and the result is the median. Change it with `runs`.
- **It waits for everything the page asks for,** images added later included. If it is still asking after 20 seconds, the test fails; with `ignore: /chat/` it does not wait for the requests that never end or repeat constantly. Videos are not waited for. If the content depends on a timer, long calculations, a worker or a live connection (`EventSource`, WebSocket), make `open` wait until it is visible: otherwise the page can look faster than it is.
- **A slow phone:** `conditions: CONDITIONS.phone` slows down the processor and the connection, to those of a mid-range phone on slow 4G. The screen stays the same size.
- **In the report:** a table with each load. All the limits exceeded appear in the same failure.
- **What cannot be measured fails:** a blank page, an `open` that clicks or types on the page it measures, an `inp` limit without `interact`, or an `interact` that does not click or press keys. `fill` does not press keys; `pressSequentially` does. A click that opens another page cannot be measured.
- **Only the last page counts:** if the page redirects with JavaScript, the time of the first one is not included. Server redirects are.
- **Chromium only,** because the other browsers do not publish all these metrics.
- **It is a laboratory measurement:** it is good for noticing that a version is slower, not for knowing what your real users see. Against a public site, the network also counts.

## Broken links

`checkLinks(page)` looks for broken links and images from the open page, with the session of the test:

```ts
await homePage.open();
const { broken } = await checkLinks(page, { pages: 20 });
expect(broken).toEqual([]);
```

- **How far it goes:** only the current page. `pages` follows the links of the same site up to that number, and `external: true` also checks other domains.
- **Each result says where the link is:** `404 enlace https://… (en https://…)`. The whole list is attached to the report.
- **`unknown`:** those the server does not let you check, such as a 401 or 403. They do not count as broken.
- **It only reads,** and skips addresses such as `logout` or `delete`. If yours have other names, add them with `skip`. If it finds nothing to check, the test fails.

Run only these tests: `npx playwright test -g @links`. The [example](../tests/the-internet/links.spec.ts) finds the two broken images of a demo.

## Accessibility

`expectAccessible(page)` analyses the page with [axe](https://github.com/dequelabs/axe-core) against WCAG 2.0, 2.1 and 2.2, levels A and AA. Call it once the page has loaded, and also after opening a dialog or causing an error.

```ts
await uploadPage.open();
// The file picker has no label.
await expectAccessible(page, { label: 1 });
```

- **Known problems:** the second argument gives the rule and how many elements it affects. The test fails if a new one appears, and also if a known one is fixed, so the list never goes stale.
- **`{ selector }`:** for rules that depend on the data, such as one problem per row: `{ listitem: { selector: '.row li' } }`. Exactly the elements that match at that moment must fail, and no others. If there are none, the rule is not expected. It compares elements, not just the total: a new one does not make up for a fixed one.
  - Wait for the data to be painted first: with no rows there is nothing to check, and the test passes.
  - Confirm the selector with data on screen. Hidden elements count too and axe does not analyse them: exclude them with `:visible`. It does not work inside an iframe or Shadow DOM.
- **`'variable'`:** when no selector tells the affected elements apart. It does not detect new elements for that rule, and fails if there are none.
- **If it fails:** the `accesibilidad` attachment in the report lists each element and how to fix it.
- **Limits:** a clean result does not guarantee an accessible page. Keyboard and screen reader use must be tested separately, and axe cannot always measure contrast.

Run only these tests: `npx playwright test -g @a11y`.

## Visual regression

`expectSameLook(page, 'catalogo')` compares the whole page with its reference screenshot and fails if the look changes. These tests carry the `@visual` tag.

- **Only in CI and in Chromium:** each system draws letters differently, so the valid screenshots are the Linux ones, in `tests/<site>/capturas/chromium-linux/`.
- **Never accepted on their own:** in CI, a missing or different screenshot is a failure. The report shows the expected one, the actual one and the difference.
- **To create or update screenshots:**
  1. In Actions, choose the branch and the site, and tick the box that generates the screenshots.
  2. Download the `capturas-<site>-chromium` artifact. The workflow first repeats the comparison 10 times and fails if any is not stable.
  3. **Look at every image:** whatever you approve becomes the correct one from then on.
  4. Copy the folder into `tests/<site>/capturas/` and push it in a commit.
- **Dates and data that change on their own:** pin them before opening the page, for example with `page.clock.setFixedTime()`. External fonts can vary too: [visual.spec.ts](../tests/saucedemo/visual.spec.ts) pins the Google Fonts stylesheet. It does not suit pages with shared data, such as orangehrm.
- **Try it on your machine:** `VISUAL=true npx playwright test -g @visual --project=chromium`. The first time it creates local screenshots, which Git ignores.

## Server failures

`@core/faults` makes requests fail in the browser itself, to check what the user sees. Requests that fail never reach the server, so it is safe on shared systems.

```ts
const { hits } = await simulateFault(page, { method: 'POST', path: '/api/v2/pim/employees' }, 'sin-red');
await addEmployeePage.form.save();
await addEmployeePage.toast.expectMessage('Unexpected Error!');
expect(hits()).toBe(1);
```

- **Available failures:** an error code with its JSON body, `'error-html'` (what a proxy returns) and `'sin-red'` (no network).
- **Slowness:** `holdRequests()` holds the request until you call `release()`, without fixed waits. After that it does reach the server: use it only with queries or with your own data.
- **Always check `hits()`:** if no request was intercepted, the test would pass without having caused the failure.
- **Expired session:** clear the cookies with `page.context().clearCookies()` instead of simulating a 401.

There are examples in [orangehrm](../tests/orangehrm/faults.spec.ts) and [toolshop](../tests/toolshop/checkout/faults.spec.ts). saucedemo and The Internet do not request data from a server, so they have no such tests.
