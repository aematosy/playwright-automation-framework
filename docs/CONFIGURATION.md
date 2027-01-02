# Sites and settings

**English** · [Español](es/CONFIGURATION.md)

How to add an application, its login, its variables, and what is hidden in the reports. Back to the [README](../README.md).

## Add a site

```bash
npm run new:site -- myapp https://myapp.com full
```

| Type | Creates |
|---|---|
| `web` (default) | Page, fixtures and spec |
| `api` | Service, fixtures and spec, without a browser |
| `full` | Both, to combine them in the same test |

```bash
SITE=myapp npx playwright test --project=chromium
```

The name takes lowercase letters, numbers and hyphens, and starts with a letter. The core, the config and the workflow are not touched.

### Add a login

Set `APP_USERNAME` and `APP_PASSWORD`, and create these three files, adapting the locators.

`src/sites/<site>/pages/LoginPage.ts`:

```ts
import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class LoginPage extends BasePage {
  readonly path = '/login';
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.getByRole('button', { name: 'Sign in' });
  }

  async login(username: string, password: string): Promise<void> {
    await this.step('Sign in', async () => {
      await this.page.getByLabel('Username').fill(username);
      await this.page.getByLabel('Password').fill(password);
      await this.readyLocator.click();
    });
  }
}
```

`src/sites/<site>/session.ts`:

```ts
import type { Page } from '@playwright/test';
import { appCredentials } from '@core/env';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';

export async function authenticate(page: Page): Promise<void> {
  const { username, password } = appCredentials();
  const loginPage = new LoginPage(page);
  await loginPage.open();
  await loginPage.login(username, password);
  await new HomePage(page).waitUntilLoaded();
}
```

**Important:** the `readyLocator` of `HomePage` must be something visible only when signed in, such as the user menu. The one the generator creates is `body`, which is always visible: with it, a failed login would be saved as a valid session.

`tests/<site>/auth.setup.ts`:

```ts
import { authFile } from '@core/env';
import { test as setup } from '@sites/<site>/fixtures';
import { authenticate } from '@sites/<site>/session';

setup.use({ trace: 'off' }); // the trace would store the password

setup('sign in', async ({ page }) => {
  await authenticate(page);
  await page.context().storageState({ path: authFile });
});
```

The session is saved in `.auth/<site>.json` and reused automatically.

If the session expires quickly, use [saucedemo](../src/sites/saucedemo/fixtures.ts) as a model: its session lasts 10 minutes, it is checked before each test, and each worker renews it when needed.

## Settings

The first value found wins: system variables, `.env`, `env/<site>.<ENV>.env` and `env/<site>.env`. If `ENV` points to a file that does not exist, the run fails instead of using another environment.

- **Real credentials:** in `.env` or as CI secrets, never in `env/*.env`. The ones included are the public ones of the demos.
- **`ERR_CERT_AUTHORITY_INVALID`:** usually a corporate proxy. Set `IGNORE_HTTPS_ERRORS=true` in `.env` only if it happens: it switches off certificate checks for every site.

Everything can be set per site and per environment. [.env.example](../.env.example) explains each variable:

| Group | Variables |
|---|---|
| Application | `BASE_URL` (subpaths allowed), `API_URL`, `APP_USERNAME`, `APP_PASSWORD` |
| Network | `HTTP_USERNAME`, `HTTP_PASSWORD`, `EXTRA_HEADERS`, `PROXY_*`, `IGNORE_HTTPS_ERRORS`, `DISABLE_HTTP2` |
| Browser | `BROWSERS`, `MOBILE_DEVICE`, `IPHONE_DEVICE`, `MOBILE_GREP`, `VIEWPORT`, `LOCALE`, `TIMEZONE`, `TEST_ID_ATTRIBUTE`, `BROWSER_HEADLESS` |
| Execution | `TEST_TIMEOUT`, `ACTION_TIMEOUT`, `NAVIGATION_TIMEOUT`, `EXPECT_TIMEOUT`, `WORKERS`, `RETRIES` |
| Native apps | `ANDROID_APP`, `ANDROID_DEVICE`, `IOS_APP`, `IOS_DEVICE`, `IOS_VERSION`, `APPIUM_URL`, `NATIVE_CAPABILITIES`, `NATIVE_START_TIMEOUT` |
| Performance | `PERFORMANCE_HOSTS`, `SOAK_SECONDS` |
| Your own application | `WEB_SERVER` |
| Reports | `TRACE`, `SECRET_VARS` |
| Screenshots and CI | `VISUAL`, `CI_AUTO` |

Read a variable of your own application with `requiredEnv('MY_VARIABLE')`, from `@core/env`.

### Supported applications

Web applications, emulated mobile Web, HTTP APIs, and [native Android and iOS apps](TESTING.md#native-apps) through Appium. An emulated phone has the screen, the touch input and the browser engine, but it is not a real phone. Desktop applications are not supported.

Logins with SSO, two-factor or CAPTCHA need their own solution in each case, such as a test user without two-factor or a session created through the API.

### What is hidden in the reports and what is not

These are replaced with `***` in steps, errors, settings, and text or JSON attachments:

- Variables with `PASSWORD`, `SECRET`, `TOKEN`, `API_KEY` or similar in their name, if the value has 6 characters or more and is not just a number.
- The `APP_`, `HTTP_` and `PROXY_` passwords and the variables in `SECRET_VARS`, whatever their value.
- The values of `EXTRA_HEADERS` and the authentication headers, such as `Cookie`, `Authorization` and `X-Api-Key`.

What is not covered:

- `--reporter=...` switches off redaction, because it replaces the reporters in the config. Use `--add-reporter=...`.
- Traces cannot be redacted: they store the headers of every request. If those are sensitive, use `TRACE=off`. The login tests and the `api` project do not record them, but `--trace on` turns them on in `api`.
- Secrets returned by the application, such as a newly created token, are not known in advance.
- Reports show fragments of the code: do not write literal tokens in the tests.
