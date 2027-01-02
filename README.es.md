<p align="center">
  <img src="docs/images/banner-es.png" alt="Playwright Automation Framework: pruebas Web, API y móvil con Playwright y TypeScript" width="100%">
</p>

<p align="center">
  <a href="https://github.com/aematosy/playwright-automation-framework/actions/workflows/playwright.yml"><img src="https://github.com/aematosy/playwright-automation-framework/actions/workflows/playwright.yml/badge.svg" alt="Estado de los tests"></a>
  <img src="https://img.shields.io/badge/Playwright-1.66-2EAD33?logo=playwright&logoColor=white" alt="Playwright 1.66">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6">
  <a href="https://aematosy.github.io/playwright-automation-framework/"><img src="https://img.shields.io/badge/Web-en_línea-2EAD33" alt="Página web"></a>
  <img src="https://img.shields.io/badge/Node.js-22.13%2B-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 22.13 o superior">
</p>

<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

Un solo framework para probar muchas aplicaciones: **Web**, **API**, **móvil**, **apps nativas** y **rendimiento**, todo en TypeScript y con los mismos reportes. Cada aplicación aporta sus páginas, servicios, datos y tests; el núcleo es común. Sus **agentes de IA** exploran la aplicación en un navegador real con el **MCP de Playwright**, y escriben y revisan los tests del plan que tú apruebas. Y no se conforma con el verde: **demuestra que tus tests detectan errores**.

<p align="center">
  <img src="docs/images/purchase.gif" alt="El mismo test de compra en Chrome de escritorio y en un iPhone emulado, con la línea de código que se ejecuta en cada paso" width="100%">
  <br><sub>Un mismo test, sin cambios, en escritorio y en un iPhone emulado. Pantallas reales, con la línea de código que produce cada una. Los marcos son decorativos.</sub>
</p>

## Contenido

1. [Qué incluye](#qué-incluye)
2. [Inicio rápido](#inicio-rápido)
3. [Ejecutar tests](#ejecutar-tests)
4. [Empieza tu proyecto](#empieza-tu-proyecto): [Web](#proyecto-web) · [API](#proyecto-de-api) · [Móvil](#proyecto-móvil) · [App nativa](#proyecto-de-app-nativa) · [Rendimiento](#pruebas-de-rendimiento)
5. [Arquitectura](#arquitectura)
6. [Calidad de los tests](#calidad-de-los-tests)
7. [Agentes de IA](#agentes-de-ia): [el equipo](#el-equipo) · [cómo usarlos](#cómo-usarlos) · [MCP de Playwright](#mcp-de-playwright)
8. [Reportes](#reportes)
9. [Integración continua](#integración-continua)
10. [Proyectos de ejemplo](#proyectos-de-ejemplo)
11. [Preguntas](#preguntas)
12. [Todas las guías](#todas-las-guías)

## Qué incluye

| | |
|---|---|
| **Web** | Chromium, Firefox y WebKit |
| **API** | Servicios y contratos tipados, sin navegador o combinados con la Web |
| **Móvil** | Android e iPhone emulados, con los mismos tests que la Web |
| **[Apps nativas](docs/es/TESTING.md#apps-nativas)** | Apps reales de Android e iOS, en emulador, simulador o teléfono, con Appium |
| **[Rendimiento](docs/es/TESTING.md#rendimiento)** | Carga, estrés, picos y resistencia de una API, con límites que hacen fallar el test |
| **[Velocidad de páginas](docs/es/TESTING.md#velocidad-de-páginas)** | Lo que tarda una página en mostrarse y reaccionar, con las Core Web Vitals de Google |
| **[Enlaces rotos](docs/es/TESTING.md#enlaces-rotos)** | Enlaces e imágenes, en una página o en todo el sitio |
| **[Accesibilidad](docs/es/TESTING.md#accesibilidad)** | WCAG A y AA con axe; avisa cuando aparece un problema nuevo |
| **[Regresión visual](docs/es/TESTING.md#regresión-visual)** | Compara con capturas que aprueba una persona |
| **[Fallos del servidor](docs/es/TESTING.md#fallos-del-servidor)** | Errores, falta de red y lentitud, simulados en el navegador |
| **[Calidad de los tests](#calidad-de-los-tests)** | Quita las acciones de un test una a una y espera que falle |
| **[Agentes de IA](#agentes-de-ia)** | Diez especialistas, con controles que no dependen de su palabra |
| **[Reportes](#reportes)** | HTML, Allure, JUnit y JSON, con la causa de cada fallo y su tendencia |
| **[Ejecución nocturna](docs/es/REPORTS_AND_CI.md#ejecución-nocturna)** | 90 noches de historial, y una incidencia cuando algo falla |
| **[Reportes seguros](docs/es/CONFIGURATION.md#qué-se-oculta-en-los-reportes-y-qué-no)** | Contraseñas y cabeceras de acceso ocultas |

## Inicio rápido

Necesitas Node 22.13+ o 24+.

```bash
git clone https://github.com/aematosy/playwright-automation-framework.git
cd playwright-automation-framework
npm ci
npx playwright install
cp .env.example .env
npm test
```

`npm test` ejecuta la tienda de ejemplo, [saucedemo](https://www.saucedemo.com), en cinco navegadores y dispositivos. Después, abre el reporte:

```bash
npm run report:html
```

`SITE`, en `.env`, indica qué aplicación se prueba. Para usar otra sin editar el archivo, ponla delante del comando: `SITE=restful-booker npm test`.

## Ejecutar tests

| Quiero… | Comando |
|---|---|
| Ejecutar todo el sitio | `npm test` |
| Hacer una comprobación rápida | `npm run test:smoke` |
| Ejecutar la suite completa en Chromium | `npm run test:regression` |
| Usar un solo navegador | `npm run test:chromium`, `test:firefox` o `test:webkit` |
| Usar Android e iPhone emulados | `npm run test:mobile` |
| Probar una API | `SITE=restful-booker npm run test:api` |
| Medir el rendimiento y la velocidad de páginas | `SITE=demo-api npm run test:performance` |
| Probar una app nativa | `npm run test:android` · `npm run test:ios` |
| Ejecutar un archivo, o un test por su línea | `npx playwright test cart.spec.ts` · `login.spec.ts:21` |
| Filtrar por etiqueta o nombre | `npx playwright test -g @critical` |
| Depurar en modo interactivo | `npm run test:ui` |
| Repetir solo lo que falló | `npm run test:failed` |
| Buscar tests inestables | `npm run test:stability` |
| Usar otro ambiente | `ENV=staging npm test` |
| Ejecutar todos los sitios, como en el CI | `npm run test:ci` |

<p align="center">
  <img src="docs/images/terminal-web.png" alt="Terminal: 21 tests de saucedemo aprobados en Chromium, Firefox, WebKit, Android e iPhone" width="85%">
  <br><sub>Salida real, con las líneas acortadas.</sub>
</p>

Todas las opciones, con sus riesgos, están en la [guía de comandos](docs/es/COMMANDS.md).

## Empieza tu proyecto

Un solo comando crea un proyecto que ya funciona. Elige el tipo:

| Tipo | Comando | Crea |
|---|---|---|
| **Web** y móvil | `npm run new:site -- myshop https://myshop.com web` | Página, fixtures, ajustes y un test |
| **API** | `npm run new:site -- myapi https://api.myshop.com api` | Servicio, fixtures, ajustes y un test, sin navegador |
| **Web + API** | `npm run new:site -- myapp https://myapp.com full` | Las dos cosas, para combinarlas en un mismo test |

No se toca el núcleo, ni la configuración de Playwright, ni el workflow del CI, que detecta el sitio nuevo por su cuenta.

### Proyecto Web

**1. Créalo y comprueba que funciona:**

```bash
npm run new:site -- myshop https://myshop.com web
SITE=myshop npx playwright test
```

**2. Describe la página.** Este comando abre la real y escribe un Page Object con los localizadores que funcionan en ella:

```bash
SITE=myshop npm run new:page -- Cart /cart
```

Quédate con los que necesites y añade las acciones. El Page Object, en `src/sites/myshop/pages/`, sabe *cómo* interactuar:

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

**3. Regístrala** en `src/sites/myshop/fixtures.ts`, para que los tests la reciban lista para usar.

**4. Escribe el test** en `tests/myshop/`. El test dice *qué* se comprueba. Este es de saucedemo:

```typescript
test('el carrito refleja los productos agregados', async ({ inventoryPage, cartPage, products }) => {
  const chosen = [products[0].name, products[2].name];
  await inventoryPage.open();
  await inventoryPage.addMany(chosen);
  await inventoryPage.header.openCart();
  await cartPage.expectItems(chosen);
});
```

¿Prefieres empezar haciendo clic? `SITE=myshop npm run record` graba lo que haces, y `/write-test` lo convierte en un test limpio.

**5. Si necesita login,** sigue [estos tres archivos](docs/es/CONFIGURATION.md#añadir-login): la sesión se guarda una vez y la reutilizan todos los tests.

### Proyecto de API

**1. Créalo y comprueba que funciona:**

```bash
npm run new:site -- myapi https://api.myshop.com api
SITE=myapi npm run test:api
```

**2. Añade un método por endpoint** en `src/sites/myapi/api/`, y el contrato de cada respuesta con zod en `models.ts`:

```typescript
export class OrdersService {
  constructor(private readonly request: APIRequestContext) {}

  get(id: number): Promise<APIResponse> {
    return this.request.get(`orders/${id}`);
  }
}
```

**3. Escribe el test** en `tests/myapi/api/`: código, contrato y datos. Este es de restful-booker, y su fixture borra la reserva al terminar:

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
  <img src="docs/images/terminal-api.png" alt="Terminal: 16 tests de la API de restful-booker aprobados" width="85%">
  <br><sub>Salida real, con las líneas acortadas.</sub>
</p>

Más sobre [capas, tokens y limpieza](docs/es/TESTING.md#api).

### Proyecto móvil

No hay que escribir nada más: un proyecto Web ya se ejecuta en los dos teléfonos.

<p align="center">
  <img src="docs/images/mobile.gif" alt="La misma compra en un Pixel 7 y un iPhone 15 emulados" width="80%">
</p>

```bash
SITE=myshop npm run test:mobile
```

En `env/myshop.env` decides los dispositivos y cuánto se repite en ellos:

```bash
MOBILE_DEVICE=Pixel 7
IPHONE_DEVICE=iPhone 15
# Por defecto, solo @smoke; un punto significa toda la suite
MOBILE_GREP=.
```

Los teléfonos son **emulados**: tamaño de pantalla, táctil y motor del navegador reales, pero no sustituyen a un teléfono físico. [Más sobre móvil](docs/es/TESTING.md#móvil).

### Proyecto de app nativa

Para una app de una tienda, no una página web. Necesita [Appium, y Android Studio o Xcode](docs/es/TESTING.md#apps-nativas). Indica dónde está la app en `env/myshop.env`:

```bash
ANDROID_APP=./apps/myshop.apk
IOS_APP=./apps/MyShop.app
```

Escribe las pantallas como si fueran páginas, y los tests en `tests/myshop/native/`. El mismo test se ejecuta en los dos sistemas:

```typescript
test('muestra la version del sistema', async ({ aboutScreen }) => {
  await aboutScreen.openFromHome();
  expect(await aboutScreen.systemVersion()).toMatch(/\d+/);
});
```

```bash
SITE=device-settings npm run test:android
```

### Pruebas de rendimiento

Van en `tests/<sitio>/performance/` y responden a dos preguntas.

**¿Aguanta la API a muchos usuarios?** Elige cuánta carga enviar y los límites que debe cumplir:

```typescript
test('carga: el catalogo responde a tiempo', async () => {
  const result = await runLoad(PROFILES.load, { path: 'products' });
  await expectWithin(result, { p95: 300, errorRate: 1, minPerSecond: 100 });
});
```

**¿Es rápida la página para un usuario?** Indica cómo abrirla y, si quieres, dónde hacer clic:

```typescript
test('se muestra y reacciona rapido', async ({ page, shopPage }) => {
  const speed = await measureSpeed(page, {
    open: () => shopPage.open(),
    interact: () => shopPage.addToCart('Product 7'),
  });
  await expectFast(speed, { ...GOOD_SPEED, ...GOOD_INTERACTION });
});
```

Prueba las dos con el ejemplo local incluido:

```bash
SITE=demo-api npm run test:performance
```

<p align="center">
  <img src="docs/images/performance-es.png" alt="Carga: unas 43.000 peticiones por segundo con 20, 50 y 100 conexiones y sin errores. Velocidad: LCP y FCP de 176 ms y CLS de 0, dentro de sus límites" width="100%">
  <br><sub>Medidas reales del ejemplo local. Las tuyas dependerán de tu equipo.</sub>
</p>

La carga solo se envía a tu propio equipo, salvo que [autorices otro servidor](docs/es/TESTING.md#rendimiento) por su nombre.

## Arquitectura

**El test dice qué se comprueba, el Page Object o el servicio sabe cómo interactuar, y la fixture prepara lo necesario.**

```mermaid
flowchart LR
  subgraph T["tests/sitio"]
    W["Specs Web"]
    A["Specs de API"]
  end
  F["Fixtures del sitio"]
  subgraph S["src/sites/sitio"]
    P["Páginas y componentes"]
    V["Servicios y contratos"]
    D["Datos de prueba"]
  end
  C["src/core<br/>ajustes, sesión, ocultación"]
  W --> F
  A --> F
  F --> P
  F --> V
  F --> D
  P --> C
  V --> C
```

```text
env/               Ajustes de cada sitio y ambiente
src/
  core/            Núcleo común: ajustes, página base, sesiones, contratos, accesibilidad, ocultación
  sites/<sitio>/   Páginas, componentes, servicios de API, datos y fixtures de cada aplicación
  utils/           Datos únicos para cada test
tests/<sitio>/     Tests Web; los de API van en api/
scripts/           Generador de sitios, reportes, matriz del CI y controles de calidad
.claude/           Agentes de IA, skills y reglas
.mcp.json          Servidores MCP de Playwright
docs/              Guías; en español, en docs/es/
```

- **Las dependencias van en una sola dirección.** El lint falla si un test contiene localizadores, si un sitio usa código de otro o si una página llama a la API.
- **Cada test es independiente:** sus propios datos y sesión, sin orden fijo, en paralelo.
- **Sin esperas fijas:** las comprobaciones se repiten hasta que se cumple la condición.

[Todas las capas, archivos y convenciones](docs/es/ARCHITECTURE.md).

## Calidad de los tests

**Un test en verde no siempre es un buen test.** Puede no comprobar nada, o pasar solo por suerte. Dos comandos lo averiguan antes de que alguien confíe en él:

<p align="center">
  <img src="docs/images/quality-es.png" alt="Cuatro controles: código limpio, un resultado comprobado, tres pases seguidos y fallar sin cada acción. Debajo, flow:mutate quita 8 acciones de un test y detecta las 8" width="100%">
  <br><sub><code>flow:mutate</code> sobre el test de compra. Salida real, abreviada.</sub>
</p>

| Comando | Qué demuestra |
|---|---|
| `npm run flow:verify -- <archivo.spec.ts>` | El test está limpio, comprueba algo y pasa tres veces seguidas |
| `npm run flow:mutate -- <archivo.spec.ts>` | Si se quita una de sus acciones, el test falla |
| `npm run flow:check` | Ningún localizador está repetido entre páginas |
| `npm run flow:pr -- 12` | Un pull request cumple las reglas |

[Cómo funciona cada control y qué no puede ver](docs/es/QUALITY.md).

## Agentes de IA

Pide lo que necesites en [Claude Code](https://claude.com/claude-code), en tu idioma. Los agentes exploran la aplicación real, diseñan el plan, escriben los tests y demuestran que funcionan. **Tú apruebas el plan, una sola vez.**

```text
/autopilot Prueba el carrito y la compra de saucedemo
```

<p align="center">
  <img src="docs/images/agents-es.png" alt="El proceso: explorer busca defectos, test-planner diseña el plan, tú lo apruebas, test-writer escribe los tests y test-reviewer aprueba o rechaza. Debajo, flow:mutate quita 8 acciones de un test y detecta las 8" width="100%">
  <br><sub>Antes de la revisión, <code>flow:mutate</code> quita cada acción que puede y espera que el test falle. Salida real, abreviada.</sub>
</p>

### El equipo

| Agente | Qué hace | Qué no hace nunca |
|---|---|---|
| **orchestrator** | Divide un objetivo grande, da cada parte al agente adecuado y solo acepta resultados demostrados | Escribir código |
| **explorer** | Recorre la aplicación como un tester experto, busca defectos y los entrega con evidencias | Escribir tests |
| **test-planner** | Decide qué probar, con prioridades y resultados esperados, sin repetir lo ya cubierto | Escribir código |
| **test-writer** | Escribe los tests Web y API del plan aprobado, y corrige lo que encuentra la revisión | Aprobar su propio trabajo |
| **flow-importer** | Convierte una grabación de TestFlow Recorder en un test que reutiliza las páginas existentes | Cambiar tests existentes |
| **test-reviewer** | Rompe cosas a propósito para demostrar que los tests lo notan, y aprueba o rechaza | Corregir nada |
| **failure-analyst** | Averigua por qué un test falla o es inestable: aplicación, localizador, test, ambiente o datos | Cambiar código |
| **test-healer** | Repara localizadores rotos por un cambio de la interfaz | Cambiar lo que comprueba un test |
| **framework-engineer** | Añade sitios, fixtures, ajustes, scripts y CI | Escribir tests de negocio |
| **qa-lead** | Informa de la cobertura, las tendencias y los defectos conocidos, y propone qué hacer primero | Ejecutar tests |

### Cómo usarlos

Abre Claude Code en la carpeta del proyecto y escribe un comando, o simplemente describe lo que quieres.

| Quiero… | Escribe |
|---|---|
| Ir de una dirección a tests revisados | `/autopilot https://myshop.com` |
| Buscar errores sin escribir tests | `/explore-app la compra de saucedemo` |
| Decidir qué probar | `/plan-tests el login de orangehrm` |
| Crear los tests de una función, de principio a fin | `/create-tests el filtro de productos de saucedemo` |
| Escribir casos ya definidos | `/write-test el carrito conserva sus productos al recargar` |
| Convertir una grabación en un test | `/import-flow recordings/my-flow.json` |
| Saber por qué falla un test | `/diagnose-failure cart.spec.ts` |
| Reparar tests tras un rediseño | `/heal-tests` |
| Revisar tests, o un pull request | `/review-tests` · `/review-pr 12` |
| Añadir una aplicación o ampliar el framework | `/engineer-framework añade el sitio myshop, https://myshop.com` |
| Saber cómo van los tests | `/quality-status` |
| Resolver un objetivo con varias partes | `/orchestrate corrige los tests en rojo y cubre la página de devoluciones` |

### MCP de Playwright

El [Model Context Protocol](https://modelcontextprotocol.io) da a los agentes un navegador real. El proyecto incluye dos servidores, en [.mcp.json](.mcp.json), que usan el Playwright ya instalado:

| Servidor | Qué hacen los agentes con él |
|---|---|
| **`playwright`** | Abrir cualquier dirección, hacer clic, escribir, leer la página y sus peticiones, y simular errores del servidor, falta de red o una sesión caducada |
| **`playwright-test`** | Partir del punto donde termina un test, ya con la sesión iniciada; ejecutar tests; y detener uno que falla en su error, con la página abierta |

**Actívalos, una sola vez:**

1. Abre una terminal en el proyecto y ejecuta `claude`.
2. Acepta `playwright` y `playwright-test` cuando pregunte por los nuevos servidores MCP.
3. Escribe `/mcp`: los dos deben aparecer como conectados.

`playwright-test` trabaja con un solo sitio: el de `SITE`. Para elegirlo al abrir Claude Code:

```bash
SITE=saucedemo claude
```

El trabajo de los agentes pasa los mismos [controles de calidad](#calidad-de-los-tests) que cualquier otro test.

[Aprobación de planes, reparaciones, revisión de PR y grabaciones en detalle](docs/es/AGENTS.md).

## Reportes

<p align="center">
  <img src="docs/images/report-allure.png" alt="Reporte de Allure del CI: 189 tests aprobados, por navegador y dispositivo, con su tendencia" width="100%">
  <br><sub>Allure: resultados por navegador y dispositivo, causas de fallo y tendencia</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/report-html.png" alt="Reporte HTML unido del CI con 193 ejecuciones aprobadas"></td>
    <td width="50%"><img src="docs/images/report-detail.png" alt="Detalle de una compra con sus pasos"></td>
  </tr>
  <tr>
    <td align="center"><sub>Todas las aplicaciones en un solo HTML</sub></td>
    <td align="center"><sub>Pasos legibles de cada test</sub></td>
  </tr>
</table>

Cada ejecución guarda sus reportes en su propia carpeta dentro de `reports/`. Si un test falla, guarda también una captura, un vídeo y una traza. **Si un localizador no encuentra nada, el reporte sugiere los elementos más parecidos de la página.** El test sigue en rojo: un cambio de la interfaz puede ser un defecto, y ocultarlo sería peor que fallar.

| Quiero… | Comando |
|---|---|
| Abrir el último reporte HTML | `npm run report:html` |
| Abrir Allure (necesita Java) | `npm run report:allure` |
| Ver las ejecuciones guardadas | `npm run report:list` |
| Encontrar tests inestables | `npm run report:flaky` |
| Ver la calidad de todos los sitios | `npm run -s report:quality` |

[Más sobre reportes y estabilidad](docs/es/REPORTS_AND_CI.md).

## Integración continua

- **GitHub Actions:** en cada push, en cada pull request y cada noche, con cada navegador y dispositivo en paralelo y un reporte unido.
- **Jenkins:** los mismos tests en Docker, con JUnit y Allure. [Cómo configurarlo](docs/es/JENKINS.md).
- **Estricto con la inestabilidad:** un test que solo pasa al reintentar hace fallar la ejecución.
- **Nocturna:** compara con las noches anteriores y abre una incidencia cuando algo se rompe.

[Jobs, secretos y ambientes](docs/es/REPORTS_AND_CI.md#integración-continua).

## Proyectos de ejemplo

Cada uno tiene un propósito distinto:

| Sitio | Qué demuestra | Tests | En el CI |
|---|---|---|---|
| [saucedemo](https://www.saucedemo.com) | Tienda: login, catálogo, carrito y compra en tres navegadores y dos teléfonos, accesibilidad y regresión visual | 29 | Siempre |
| [restful-booker](https://restful-booker.herokuapp.com/apidoc) | API: autenticación, alta, consulta, cambio y borrado, con sus casos negativos | 16 | Siempre |
| [the-internet](https://the-internet.herokuapp.com) | Diálogos, iframes, pestañas, subidas, tablas, contenido asíncrono y enlaces rotos | 31 | Siempre |
| [orangehrm](https://opensource-demo.orangehrmlive.com) | Recursos humanos: Web y API combinadas, permisos, fallos del servidor y defectos conocidos | 64 | A mano |
| [toolshop](https://practicesoftwaretesting.com) | Tienda con Web y API separadas: permisos, catálogo, carrito, compra, favoritos y defectos conocidos | 36 | A mano |
| [demo-api](scripts/demo-server.mjs) | Rendimiento: carga sobre una API local, y velocidad de una página local | 8 | Siempre |
| [device-settings](tests/device-settings) | App nativa: los Ajustes de Android e iOS | 1 | No, necesita un emulador |

Son los tests distintos a 1 de enero de 2027; saucedemo ejecuta 133 porque los repite en cada navegador. orangehrm y toolshop son demos compartidas que cambian o se reinician, por eso se lanzan a mano.

## Preguntas

<details>
<summary><b>¿Es gratis?</b></summary>

Sí, el framework y todas las librerías que usa.
</details>

<details>
<summary><b>¿Funciona en Windows, macOS y Linux?</b></summary>

Sí. La excepción son las apps de iOS: necesitan un Mac, porque Apple solo ofrece Xcode ahí.
</details>

<details>
<summary><b>¿Por qué no Gherkin?</b></summary>

Añade una capa de archivos que mantener, y los reportes ya muestran pasos legibles. [El razonamiento completo](docs/es/ARCHITECTURE.md#por-qué-page-object-model-y-no-gherkin).
</details>

<details>
<summary><b>¿Por qué un localizador roto no se repara solo?</b></summary>

Porque el test pasaría y nadie sabría que la página cambió. Aquí el reporte sugiere el localizador nuevo y tú decides.
</details>

<details>
<summary><b>Me sale un error de certificado. ¿Qué hago?</b></summary>

Suele ser el proxy de tu empresa. Pon `IGNORE_HTTPS_ERRORS=true` en tu `.env`, solo si te ocurre.
</details>

<details>
<summary><b>He encontrado un error o tengo una idea</b></summary>

Abre una [incidencia](https://github.com/aematosy/playwright-automation-framework/issues) o un pull request. Antes de enviarlo, ejecuta `npm run typecheck && npm run lint && npm run flow:check`.
</details>

## Todas las guías

| Guía | Contenido |
|---|---|
| [Arquitectura y convenciones](docs/es/ARCHITECTURE.md) | Capas, carpetas, localizadores y etiquetas |
| [Tipos de prueba](docs/es/TESTING.md) | API, móvil, apps nativas, rendimiento, velocidad de páginas, enlaces, accesibilidad, regresión visual y fallos del servidor |
| [Calidad de los tests](docs/es/QUALITY.md) | Controles sobre los tests, pull requests, grabaciones y límites conocidos |
| [Agentes de IA](docs/es/AGENTS.md) | Planes aprobados, reparaciones, revisiones y herramientas |
| [Sitios y ajustes](docs/es/CONFIGURATION.md) | Añadir una aplicación, login, variables y datos ocultos |
| [Reportes y CI](docs/es/REPORTS_AND_CI.md) | Evidencias, estabilidad, GitHub Actions y ejecución nocturna |
| [Jenkins](docs/es/JENKINS.md) | Instalación y uso |
| [Comandos](docs/es/COMMANDS.md) | Todas las opciones, con sus riesgos |
| [Problemas conocidos](docs/es/KNOWN_ISSUES.md) | Límites de los sitios de ejemplo |

## Licencia

[ISC](LICENSE): puedes usar, modificar y distribuir el código, también con fines comerciales, siempre que conserves el aviso de copyright.

Proyecto independiente. Playwright y su logo pertenecen a Microsoft.
