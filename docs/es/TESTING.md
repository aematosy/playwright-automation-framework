# Tipos de prueba

[English](../TESTING.md) · **Español**

API, móvil emulado, apps nativas, rendimiento, velocidad de páginas, enlaces rotos, accesibilidad, regresión visual y fallos del servidor. Vuelve al [README](../../README.es.md).

## API

Los specs de `tests/<sitio>/api/` se ejecutan en el proyecto `api`, sin navegador.

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| Servicios | `src/sites/<sitio>/api/*Service.ts` | Un método por endpoint; devuelven la respuesta sin validar |
| Contratos | `src/sites/<sitio>/api/models.ts` | Esquemas zod, de los que se derivan los tipos |
| Datos | `src/sites/<sitio>/data/` | Datos válidos y únicos por test |
| Fixtures | `src/sites/<sitio>/fixtures.ts` | Token por worker y borrado automático de lo creado |
| Tests | `tests/<sitio>/api/` | Estado, contrato y comparación de datos |

`API_URL` es opcional: si falta, se usa `BASE_URL`. La fixture `apiRequest` da acceso a la API también desde un test Web, para preparar datos o comprobar resultados. Los defectos conocidos, de una API o de una página, se marcan con `knownDefect()`, y el test avisa cuando se corrigen. [orangehrm](../../tests/orangehrm) es el ejemplo de Web y API combinadas.

## Móvil

Los mismos tests de escritorio se ejecutan en un Android y un iPhone emulados, sin escribirlos otra vez:

| Proyecto | Dispositivo por defecto | Motor | Cambiarlo |
|---|---|---|---|
| `mobile` | Pixel 7 | Chromium | `MOBILE_DEVICE` |
| `iphone` | iPhone 15 | WebKit | `IPHONE_DEVICE` |

```bash
SITE=saucedemo npm run test:mobile
SITE=saucedemo IPHONE_DEVICE="iPhone 14 Pro Max" npx playwright test --project=iphone
```

- **Dispositivos:** sirve cualquier nombre de la lista de [dispositivos de Playwright](https://playwright.dev/docs/emulation#devices). Si el nombre no existe, la ejecución se detiene y lo indica.
- **Qué tests se repiten:** por defecto, solo los `@smoke`. Con `MOBILE_GREP=.`, como en saucedemo, toda la suite.
- **Viene activado:** para dejarlo fuera de un sitio, indica en su `BROWSERS` solo los navegadores que quieras.
- **Qué emula:** tamaño y densidad de pantalla, táctil, identificación del navegador y su motor. **No es un teléfono real:** no mide su rendimiento. Para apps de una tienda, mira [apps nativas](#apps-nativas).
- **Alturas distintas:** la página del iPhone es más corta que la del Pixel porque Playwright descuenta el espacio de las barras de Safari.

## Apps nativas

Apps reales de Android e iOS, en un emulador, un simulador o un teléfono, con [Appium](https://appium.io). Los tests usan el mismo ejecutor, fixtures y reportes que los demás, y van en `tests/<sitio>/native/`.

**Lo que necesitas, una sola vez:** Node 22.23.4+, 24.22.1+ o 26.12.1+, que es lo que pide el cliente de Appium; Android Studio para Android, Xcode en un Mac para iOS, y Appium con sus drivers:

```bash
npm install --global appium
```

```bash
appium driver install uiautomator2
```

```bash
appium driver install xcuitest
```

**Ajustes**, en `env/<sitio>.env` o `.env`:

| Variable | Valor |
|---|---|
| `ANDROID_APP`, `IOS_APP` | Ruta o dirección del `.apk` o `.app`, o el identificador de una app instalada, como `com.android.settings` |
| `ANDROID_DEVICE` | Nombre del emulador que se arranca. Sin él, se usa el que ya esté en marcha |
| `IOS_DEVICE`, `IOS_VERSION` | Nombre del simulador, y su versión de iOS si Xcode es más nuevo |
| `APPIUM_URL` | Servidor de Appium. Por defecto, `http://127.0.0.1:4723`, que se arranca solo si no está en marcha |
| `NATIVE_CAPABILITIES` | Cualquier otra [capability de Appium](https://appium.io/docs/en/latest/guides/caps/), en JSON |

```bash
SITE=device-settings npm run test:android
```

```bash
SITE=device-settings IOS_DEVICE="iPhone 18 Pro" npm run test:ios
```

**Escribe una pantalla** en `src/sites/<sitio>/pages/`, como una página, pero que recibe `app`:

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

- **Cada acción espera** a su elemento, como hace Playwright, y aparece como un paso en el reporte. `scrollTo()` baja hasta que se ve.
- **Localizadores:** `getById` usa el identificador de accesibilidad, igual en los dos sistemas y en cualquier idioma. Después, `getByText`. `find` admite un localizador de Appium distinto para cada sistema.
- **Cada test reinicia la app.** Si falla, el reporte guarda la pantalla y la lista de sus elementos.
- **Un dispositivo por sistema:** los tests de cada uno van en orden. Android e iOS pueden ejecutarse a la vez.
- **Nunca en el CI por defecto:** necesitan un emulador. [device-settings](../../tests/device-settings) es el ejemplo; usa la app Ajustes de cada sistema, así que no hay que descargar nada.

## Rendimiento

Pruebas de carga contra una API, con [autocannon](https://github.com/mcollina/autocannon), escritas en TypeScript como las demás. Van en `tests/<sitio>/performance/`.

```ts
test('the catalogue answers in time', async () => {
  const result = await runLoad(PROFILES.load, { path: 'products' });
  await expectWithin(result, { p95: 300, errorRate: 1, minPerSecond: 100 });
});
```

| Perfil | A qué responde |
|---|---|
| `load` | ¿Aguanta el uso normal? |
| `stress` | ¿Dónde empieza a degradarse? Hasta 100 conexiones, por escalones |
| `spike` | ¿Se recupera tras un pico repentino? |
| `soak` | ¿Empeora con el tiempo? 30 segundos; cámbialo con `SOAK_SECONDS` |

Un perfil es solo una lista de `{ connections, seconds }`: escribe el tuyo si ninguno te sirve.

```bash
SITE=demo-api npm run test:performance
```

- **Qué cuenta como error:** otro código de respuesta, una conexión cortada y una petición que nunca recibe respuesta. Si un tramo entero se queda sin respuestas, el porcentaje de errores es del 100 %.
- **Ejecútalo solo:** otros tests a la vez falsearían los tiempos. `test:performance`, `test:ci` y GitHub Actions ya lo hacen así.
- **Límite conocido:** un servidor Node con `maxRequestsPerSocket` muestra muchos errores 503, porque la herramienta de carga sigue usando una conexión que el servidor ha avisado que cierra. Las respuestas sin longitud que terminan cerrando la conexión también cuentan como errores. Y un servidor que anuncia el cierre pero nunca lo hace puede dejar la prueba casi sin peticiones y sin errores: pon `minPerSecond` para notarlo.
- **Solo envía carga a tu propio equipo.** Cualquier otro servidor necesita su nombre en `PERFORMANCE_HOSTS`, y el permiso de quien lo gestiona: una prueba de carga puede tumbar un sistema.
- **Límites:** `p95` y `p99` en milisegundos (el tiempo en el que llega el 95 % o el 99 % de las respuestas), `errorRate` en porcentaje y `minPerSecond`. Todos los que se superen salen en el mismo fallo. Sácalos de los requisitos de tu aplicación, no de lo que mide hoy.
- **En el reporte:** una tabla con cada tramo, incluida la respuesta más lenta. Mírala también: una parada breve apenas mueve los percentiles, porque cada conexión solo espera una vez.
- **De uno en uno:** se ejecutan solos y sin reintentos, para que otros tests no falseen las cifras.
- **Alcance:** la carga sale de un solo equipo y es solo HTTP. Sirve para comparar versiones y encontrar límites, no para simular cientos de miles de usuarios. Para lo que ve un usuario en el navegador, usa la [velocidad de páginas](#velocidad-de-páginas).
- **Tu propia aplicación, arrancada sola:** con `WEB_SERVER=npm start` en `env/<sitio>.env`, Playwright la arranca y espera a `BASE_URL`. [demo-api](../../env/demo-api.env) lo hace.

## Velocidad de páginas

Lo que tarda una página en mostrarse y reaccionar para un usuario, en un navegador real. No hay que instalar nada más. Estos tests también van en `tests/<sitio>/performance/`:

```ts
test('the shop is fast', async ({ page, shopPage }) => {
  const speed = await measureSpeed(page, {
    open: () => shopPage.open(),
    interact: () => shopPage.addToCart('Product 7'),
  });
  await expectFast(speed, { ...GOOD_SPEED, ...GOOD_INTERACTION });
});
```

| Métrica | A qué responde | `GOOD_SPEED` |
|---|---|---|
| `ttfb` | ¿Cuánto tarda el servidor en empezar a responder? | 800 ms |
| `fcp` | ¿Cuándo aparece el primer texto o imagen? | 1.800 ms |
| `lcp` | ¿Cuándo parece cargada la página? | 2.500 ms |
| `cls` | ¿Cuánto se mueve el contenido mientras carga? | 0,1 |
| `inp` | ¿Cuánto tarda la pantalla en reaccionar a un clic o una tecla? | 200 ms, en `GOOD_INTERACTION` |

Son los límites que Google [considera buenos](https://web.dev/articles/vitals). Usa los tuyos pasando un objeto: `{ lcp: 1500 }`.

- **Varias cargas, sin caché ni service workers:** cinco por defecto, y el resultado es la mediana. Cámbialo con `runs`.
- **Espera a todo lo que pide la página,** también a las imágenes que añade después. Si a los 20 segundos sigue pidiendo datos, el test falla; con `ignore: /chat/` no espera las peticiones que nunca terminan o se repiten sin parar. A los vídeos no los espera. Si el contenido depende de un temporizador, de cálculos largos, de un worker o de una conexión en vivo (`EventSource`, WebSocket), haz que `open` espere a que se vea: si no, la página puede parecer más rápida de lo que es.
- **Un teléfono lento:** `conditions: CONDITIONS.phone` ralentiza el procesador y la conexión, hasta los de un teléfono de gama media con 4G lento. El tamaño de la pantalla no cambia.
- **En el reporte:** una tabla con cada carga. Todos los límites superados salen en el mismo fallo.
- **Lo que no se puede medir, falla:** una página en blanco, un `open` que hace clic o escribe en la página que mide, un límite de `inp` sin `interact`, o un `interact` que no hace clic ni pulsa teclas. `fill` no pulsa teclas; `pressSequentially` sí. Un clic que abre otra página no se puede medir.
- **Solo cuenta la última página:** si la página redirige con JavaScript, el tiempo de la primera no se incluye. Las redirecciones del servidor, sí.
- **Solo en Chromium,** porque los demás navegadores no publican todas estas métricas.
- **Es una medida de laboratorio:** sirve para notar que una versión es más lenta, no para saber qué ven tus usuarios reales. Contra un sitio público, la red también cuenta.

## Enlaces rotos

`checkLinks(page)` busca enlaces e imágenes rotos desde la página abierta, con la sesión del test:

```ts
await homePage.open();
const { broken } = await checkLinks(page, { pages: 20 });
expect(broken).toEqual([]);
```

- **Hasta dónde llega:** solo la página actual. `pages` sigue los enlaces del mismo sitio hasta ese número, y `external: true` comprueba también otros dominios.
- **Cada resultado dice dónde está el enlace:** `404 enlace https://… (en https://…)`. La lista completa se adjunta al reporte.
- **`unknown`:** los que el servidor no deja comprobar, como un 401 o un 403. No cuentan como rotos.
- **Solo lee,** y se salta direcciones como `logout` o `delete`. Si las tuyas tienen otros nombres, añádelos con `skip`. Si no encuentra nada que comprobar, el test falla.

Ejecutar solo estos tests: `npx playwright test -g @links`. El [ejemplo](../../tests/the-internet/links.spec.ts) encuentra las dos imágenes rotas de una demo.

## Accesibilidad

`expectAccessible(page)` analiza la página con [axe](https://github.com/dequelabs/axe-core) según WCAG 2.0, 2.1 y 2.2, niveles A y AA. Se llama con la página ya cargada, también después de abrir un diálogo o provocar un error.

```ts
await uploadPage.open();
// El selector de archivo no tiene etiqueta.
await expectAccessible(page, { label: 1 });
```

- **Problemas conocidos:** el segundo argumento indica la regla y cuántos elementos afecta. El test falla si aparece uno nuevo y también si uno conocido se corrige, para que la lista no quede anticuada.
- **`{ selector }`:** para reglas que dependen de los datos, como un problema por fila: `{ listitem: { selector: '.fila li' } }`. Deben fallar justo los elementos que coinciden en ese momento, y ninguno más. Si no hay ninguno, la regla no se espera. Compara elementos, no solo el total: uno nuevo no compensa a uno corregido.
  - Espera antes a que se pinten los datos: sin filas no hay nada que comprobar y el test pasa.
  - Confirma el selector con datos en pantalla. Los elementos ocultos también cuentan y axe no los analiza: exclúyelos con `:visible`. No sirve dentro de un iframe o de Shadow DOM.
- **`'variable'`:** cuando ningún selector distingue los elementos afectados. No detecta elementos nuevos de esa regla y falla si no hay ninguno.
- **Si falla:** el adjunto `accesibilidad` del reporte indica cada elemento y cómo corregirlo.
- **Límites:** un resultado limpio no garantiza que la página sea accesible. El uso con teclado o con lector de pantalla hay que probarlo aparte, y axe no siempre puede medir el contraste.

Ejecutar solo estos tests: `npx playwright test -g @a11y`.

## Regresión visual

`expectSameLook(page, 'catalogo')` compara la página completa con su captura de referencia y falla si cambia el aspecto. Los tests llevan la etiqueta `@visual`.

- **Solo en el CI y en Chromium:** las letras se dibujan distinto en cada sistema, así que las capturas válidas son las de Linux, en `tests/<sitio>/capturas/chromium-linux/`.
- **Nunca se aceptan solas:** en el CI, una captura que falta o que cambia es un fallo. El reporte muestra la esperada, la actual y la diferencia.
- **Crear o actualizar capturas:**
  1. En Actions, elige la rama y el sitio, y marca la casilla de generar las capturas.
  2. Descarga el artefacto `capturas-<sitio>-chromium`. El workflow repite antes la comparación 10 veces y falla si alguna no es estable.
  3. **Mira cada imagen:** lo que apruebes será lo correcto a partir de entonces.
  4. Copia la carpeta en `tests/<sitio>/capturas/` y súbela con un commit.
- **Fechas y datos que cambian solos:** fíjalos antes de abrir la página, por ejemplo con `page.clock.setFixedTime()`. Las fuentes externas también pueden variar: [visual.spec.ts](../../tests/saucedemo/visual.spec.ts) fija la hoja de Google Fonts. No sirve para páginas con datos compartidos, como orangehrm.
- **Probar en tu equipo:** `VISUAL=true npx playwright test -g @visual --project=chromium`. La primera vez crea capturas locales, que Git ignora.

## Fallos del servidor

`@core/faults` hace fallar peticiones en el propio navegador, para comprobar qué ve el usuario. Las peticiones que fallan no llegan al servidor, así que se puede usar en sistemas compartidos.

```ts
const { hits } = await simulateFault(page, { method: 'POST', path: '/api/v2/pim/employees' }, 'sin-red');
await addEmployeePage.form.save();
await addEmployeePage.toast.expectMessage('Unexpected Error!');
expect(hits()).toBe(1);
```

- **Fallos disponibles:** un código de error con su cuerpo JSON, `'error-html'` (el que devuelve un proxy) y `'sin-red'` (sin conexión).
- **Lentitud:** `holdRequests()` retiene la petición hasta llamar a `release()`, sin esperas fijas. Después sí llega al servidor: úsalo solo con consultas o con datos propios.
- **Comprueba siempre `hits()`:** sin ninguna petición interceptada, el test pasaría sin haber provocado el fallo.
- **Sesión caducada:** borra las cookies con `page.context().clearCookies()` en lugar de simular un 401.

Hay ejemplos en [orangehrm](../../tests/orangehrm/faults.spec.ts) y [toolshop](../../tests/toolshop/checkout/faults.spec.ts). saucedemo y The Internet no piden datos a un servidor, así que no tienen estos tests.
