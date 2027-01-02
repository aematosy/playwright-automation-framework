# Sitios y configuración

[English](../CONFIGURATION.md) · **Español**

Cómo agregar una aplicación, su login, sus variables y qué se oculta en los reportes. Vuelve al [README](../../README.es.md).

## Agregar un sitio

```bash
npm run new:site -- miapp https://miapp.com full
```

| Tipo | Crea |
|---|---|
| `web` (por defecto) | Página, fixtures y spec |
| `api` | Servicio, fixtures y spec, sin navegador |
| `full` | Ambos, para combinarlos en un mismo test |

```bash
SITE=miapp npx playwright test --project=chromium
```

El nombre lleva minúsculas, números y guiones, y empieza por letra. El núcleo, el config y el workflow no se tocan.

### Añadir login

Define `APP_USERNAME` y `APP_PASSWORD` y crea estos tres archivos, adaptando los localizadores.

`src/sites/<sitio>/pages/LoginPage.ts`:

```ts
import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class LoginPage extends BasePage {
  readonly path = '/login';
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.getByRole('button', { name: 'Entrar' });
  }

  async login(username: string, password: string): Promise<void> {
    await this.step('Iniciar sesion', async () => {
      await this.page.getByLabel('Usuario').fill(username);
      await this.page.getByLabel('Contraseña').fill(password);
      await this.readyLocator.click();
    });
  }
}
```

`src/sites/<sitio>/session.ts`:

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

**Importante:** el `readyLocator` de `HomePage` debe ser algo que solo se vea con la sesión iniciada, como el menú del usuario. El que crea el generador es `body`, que siempre está visible: con él, un login fallido se guardaría como sesión válida.

`tests/<sitio>/auth.setup.ts`:

```ts
import { authFile } from '@core/env';
import { test as setup } from '@sites/<sitio>/fixtures';
import { authenticate } from '@sites/<sitio>/session';

setup.use({ trace: 'off' }); // el trace guardaría la contraseña

setup('iniciar sesion', async ({ page }) => {
  await authenticate(page);
  await page.context().storageState({ path: authFile });
});
```

La sesión se guarda en `.auth/<sitio>.json` y se reutiliza sola.

Si la sesión caduca pronto, usa como modelo [saucedemo](../../src/sites/saucedemo/fixtures.ts): su sesión dura 10 minutos, se comprueba antes de cada test y cada worker la renueva cuando hace falta.

## Configuración

Gana el primer valor que se encuentre: variables del sistema, `.env`, `env/<sitio>.<ENV>.env` y `env/<sitio>.env`. Si `ENV` apunta a un archivo que no existe, la ejecución falla en lugar de usar otro ambiente.

- **Credenciales reales:** en `.env` o como secretos de CI, nunca en `env/*.env`. Las incluidas son las públicas de las demos.
- **`ERR_CERT_AUTHORITY_INVALID`:** suele ser un proxy corporativo. Pon `IGNORE_HTTPS_ERRORS=true` en `.env` solo si te ocurre: desactiva la comprobación de certificados en todos los sitios.

Todo se puede fijar por sitio y por ambiente. [.env.example](../../.env.example) explica cada variable:

| Grupo | Variables |
|---|---|
| Aplicación | `BASE_URL` (admite subrutas), `API_URL`, `APP_USERNAME`, `APP_PASSWORD` |
| Red | `HTTP_USERNAME`, `HTTP_PASSWORD`, `EXTRA_HEADERS`, `PROXY_*`, `IGNORE_HTTPS_ERRORS`, `DISABLE_HTTP2` |
| Navegador | `BROWSERS`, `MOBILE_DEVICE`, `IPHONE_DEVICE`, `MOBILE_GREP`, `VIEWPORT`, `LOCALE`, `TIMEZONE`, `TEST_ID_ATTRIBUTE`, `BROWSER_HEADLESS` |
| Ejecución | `TEST_TIMEOUT`, `ACTION_TIMEOUT`, `NAVIGATION_TIMEOUT`, `EXPECT_TIMEOUT`, `WORKERS`, `RETRIES` |
| Apps nativas | `ANDROID_APP`, `ANDROID_DEVICE`, `IOS_APP`, `IOS_DEVICE`, `IOS_VERSION`, `APPIUM_URL`, `NATIVE_CAPABILITIES`, `NATIVE_START_TIMEOUT` |
| Rendimiento | `PERFORMANCE_HOSTS`, `SOAK_SECONDS` |
| Tu propia aplicación | `WEB_SERVER` |
| Reportes | `TRACE`, `SECRET_VARS` |
| Capturas y CI | `VISUAL`, `CI_AUTO` |

Una variable propia de tu aplicación se lee con `requiredEnv('MI_VARIABLE')`, de `@core/env`.

### Qué aplicaciones admite

Aplicaciones Web, Web móvil emulada, API HTTP y [apps nativas de Android e iOS](TESTING.md#apps-nativas) con Appium. Un móvil emulado tiene la pantalla, el táctil y el motor del navegador, pero no es un teléfono real. No admite aplicaciones de escritorio.

El login con SSO, doble factor o CAPTCHA necesita una solución propia en cada caso, como un usuario de prueba sin doble factor o una sesión creada por API.

### Qué se oculta en los reportes y qué no

Se reemplazan por `***` en pasos, errores, configuración y adjuntos de texto o JSON:

- Las variables con `PASSWORD`, `SECRET`, `TOKEN`, `API_KEY` o similar en el nombre, si su valor tiene 6 caracteres o más y no es solo un número.
- Las contraseñas de `APP_`, `HTTP_` y `PROXY_` y las variables de `SECRET_VARS`, con cualquier valor.
- Los valores de `EXTRA_HEADERS` y las cabeceras de autenticación, como `Cookie`, `Authorization` y `X-Api-Key`.

Lo que no cubre:

- `--reporter=...` desactiva la censura porque sustituye los reporters del config. Usa `--add-reporter=...`.
- Los traces no se pueden censurar: guardan las cabeceras de cada petición. Si son sensibles, usa `TRACE=off`. Los tests de login y el proyecto `api` no los graban, pero `--trace on` los activa en `api`.
- Los secretos que devuelve la aplicación, como un token recién creado, no se conocen de antemano.
- Los reportes muestran fragmentos del código: no escribas tokens literales en los tests.
