# Guía de comandos

[English](../COMMANDS.md) · **Español**

Comandos de Playwright 1.66.1 agrupados en las ocho categorías del framework. No hay una CLI propia: se usan la de Playwright y los scripts de `package.json`. Vuelve al [README](../../README.es.md).

**Cómo leer la columna Prueba:** `E` = ejecutado en este proyecto; `A` = comprobado solo en la ayuda de la CLI (abre ventanas, instala software o necesita Git).

**Pasar opciones a un script de npm:** van después de `--`.

```bash
npm run test:chromium -- --grep @negative --workers=2
```

**Elegir sitio y ambiente:** `SITE` es obligatorio. Se define en `.env` o se antepone a cualquier comando de tests, igual que `ENV`.

```bash
SITE=restful-booker npx playwright test --project=api
```

## Tres reglas para no filtrar credenciales ni perder reportes

1. **Usa `--add-reporter`, no `--reporter`.** `--reporter` sustituye los reporters del config, incluido el que oculta la contraseña.
2. **`--trace on` anula el `trace: 'off'` del proyecto `api`:** el trace guardará el token y las credenciales. No compartas ese archivo. Los tests de login de saucedemo no se ven afectados.
3. **Cada ejecución guarda sus reportes y evidencias en `reports/<RUN_ID>/`** y no pisa las anteriores, ni otra que esté en marcha. En cambio, `blob-report/` se vacía en cada ejecución. `--list` no crea nada.

## 1. Setup

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Instalar dependencias | `npm ci` | | Node 22.13+ o 24+ | Borra y recrea `node_modules` | A |
| Instalar navegadores | `npm run setup:browsers` | `--force`, `--only-shell` | Red | Elimina navegadores que ninguna instalación use, salvo con `--no-remove` | A |
| Instalar solo uno | `npx playwright install chromium` | `firefox`, `webkit` | Red | Los demás proyectos fallarán. Chromium hace falta siempre en sitios con login previo | A |
| Ver qué se instalaría | `npm run setup:check` | | | No indica si ya está instalado | E |
| Ver lo instalado | `npx playwright install --list` | | | Incluye otros proyectos del equipo | E |
| Dependencias del sistema | `npx playwright install-deps` | `--dry-run` | Administrador | Modifica el sistema; pensado para Linux y CI | A |
| Navegadores y dependencias | `npx playwright install --with-deps` | | Administrador | Igual que el anterior; es lo que usa el CI | A |

## 2. Run

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Todos los tests del sitio | `npm test` | Todas las de `test` | Navegadores y red | Ejecuta los proyectos de `BROWSERS`, 5 por defecto | E |
| Todos los sitios, como en el CI | `npm run test:ci` | Sitio, ambiente y filtro: `-- saucedemo "" @smoke` | Red | Une el reporte en `reports/`. Con `CI=true`: 2 reintentos, y un intermitente cuenta como fallo | E |
| Un navegador | `npm run test:chromium` | `test:firefox`, `test:webkit`, `test:mobile` | | `test:mobile` usa los proyectos `mobile` (Android) e `iphone`. Ejecutan solo `@smoke`, salvo que cambie `MOBILE_GREP`, como en saucedemo | E |
| Tests API | `SITE=restful-booker npm run test:api` | `--workers` | Un sitio con `tests/<sitio>/api/` | Este ejemplo crea y borra datos en una API pública | E |
| Pruebas de rendimiento | `SITE=demo-api npm run test:performance` | `-g`, `SOAK_SECONDS` | Un sitio con `tests/<sitio>/performance/` | Solo envía carga a este equipo, salvo que `PERFORMANCE_HOSTS` nombre otro servidor | E |
| App nativa de Android | `SITE=device-settings npm run test:android` | `ANDROID_DEVICE=<emulador>` | [Appium y Android Studio](TESTING.md#apps-nativas) | El ejemplo espera el teléfono en inglés | E |
| App nativa de iOS | `SITE=device-settings npm run test:ios` | `IOS_DEVICE`, `IOS_VERSION` | [Appium y Xcode](TESTING.md#apps-nativas) | La primera ejecución puede tardar varios minutos | E |
| Un archivo | `npx playwright test cart.spec.ts` | `--project` | | Es una expresión regular sobre la ruta | E |
| Una carpeta | `npx playwright test tests/saucedemo/shop` | `--project` | | | E |
| Un test por línea | `npx playwright test login.spec.ts:21` | `--project` | | La línea cambia al editar | E |
| Ver el navegador | `npm run test:headed` | `--workers=1` | Pantalla | Más lento | A |
| Otro ambiente | `ENV=staging npm test` | `SITE` | `env/<sitio>.staging.env` | Falla si el archivo no existe | E |

## 3. Debug

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Modo interactivo | `npm run test:ui` | `--ui-port`, `--ui-host` | Pantalla | Con `--ui-host=0.0.0.0` queda expuesto a la red | A |
| Inspector paso a paso | `npm run test:debug -- login.spec.ts:21` | | Pantalla | Un worker y sin timeout | A |
| Depurar desde la terminal | `npx playwright test cart.spec.ts --debug=cli` | | `playwright-cli` | El test queda en pausa hasta conectarse | E |
| Grabar trace siempre | `npx playwright test cart.spec.ts --trace on` | `retain-on-failure`, `on-first-retry` | | Ver regla 2 | E |
| Abrir un trace | `npm run report:trace -- reports/<RUN_ID>/evidencias/<carpeta>/trace.zip` | `--port` | Pantalla | | A |
| Leer un trace en la terminal | `npx playwright trace open <trace.zip>` | Después `trace actions`, `trace errors`, `trace requests`, `trace close` | | Extrae archivos hasta `trace close` | E |

## 4. Filter

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Por etiqueta | `npm run test:smoke` | `test:critical`, `test:regression` | | Solo Chromium | E |
| Por nombre o etiqueta | `npx playwright test -g "@negative"` | `--project` | | Expresión regular | E |
| Una etiqueta u otra | `npx playwright test -g "@smoke\|@negative"` | | Comillas | En la terminal se escribe `\|` sin la barra invertida | E |
| Dos etiquetas a la vez | `npx playwright test -g "(?=.*@auth)(?=.*@negative)"` | | Comillas | | E |
| Excluir | `npx playwright test --grep-invert @negative` | Se combina con `-g` | | | E |
| Repetir los fallidos | `npm run test:failed` | `--project` | Una ejecución anterior con fallos | Usa solo la última ejecución del mismo sitio y ambiente | E |
| Listar sin ejecutar | `npm run test:list` | `-g`, `--project` | | | E |
| Solo archivos modificados | `npx playwright test --only-changed` | Una rama: `--only-changed=main` | Repositorio Git | Solo detecta cambios respecto a la rama o commit indicado | E |
| Prohibir `test.only` | `npx playwright test --forbid-only` | | | Activo por defecto en CI | E |

## 5. Scale

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Número de workers | `npx playwright test --workers=4` | Porcentaje: `50%` | CPU suficiente | Demasiados workers causan fallos por lentitud | E |
| Paralelismo total | `npx playwright test --fully-parallel` | | | Ya activo en el config | A |
| Dividir la suite | `npx playwright test --shard=1/2 --add-reporter=blob` | | | Cada parte borra el `blob-report/` anterior de esa máquina | E |
| Buscar inestabilidad | `npm run test:stability` | `--repeat-each`, `--shuffle=<semilla>` | | 5 veces más carga sobre el sitio | E |
| Reintentar | `npx playwright test --retries=2` | | | No corrige la causa; en CI ya son 2 | E |
| Demostrar que un spec detecta errores | `SITE=saucedemo npm run flow:mutate -- tests/saucedemo/shop/cart.spec.ts` | `-g <título>` | Red | Comprueba que el test pasa y lo repite sin una de sus acciones cada vez, en una copia desechable. Lista las que no puede quitar porque el test usa lo que devuelven, y entonces da `PARCIAL`, habitual en API; si no puede quitar ninguna, `NO VERIFICADO`. No lo uses fuera de demos si las acciones compran o envían algo. No comprueba los valores esperados | E |
| Fallar si hay intermitentes | `npx playwright test --retries=1 --fail-on-flaky-tests` | | Reintentos activos | En local, sin esta opción, un test intermitente termina en éxito. En CI ya está activa | E |
| Parar al primer fallo | `npx playwright test -x` | `--max-failures=3` | | El resto no se ejecuta | E |

## 6. Report

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Ver las ejecuciones guardadas | `npm run report:list` | | | Se acumulan: bórralas a mano cuando no hagan falta | E |
| Abrir el reporte HTML | `npm run report:html` | Una concreta: `-- <RUN_ID>` | Una ejecución anterior | | E |
| Generar Allure | `npm run report:allure:generate` | `-- <RUN_ID>`; `report:allure` también lo abre; `ALLURE_HISTORY` cambia la carpeta de la tendencia | Java | Un solo archivo, sin servidor. La tendencia se guarda en `reports/.tendencia/` | E |
| Ver tests inestables | `npm run report:flaky` | | Varias ejecuciones guardadas | Compara solo lo que haya en `reports/` | E |
| Ver el estado de la calidad | `npm run -s report:quality` | Un sitio: `-- saucedemo`; `--offline`; `--history <carpeta>` | `gh` con sesión para el historial y el CI | No ejecuta tests. Sin conexión marca esa parte como NO VERIFICADO | E |
| Poner nombre a la ejecución | `RUN_ID=entrega-1 npm test` | | | Falla si ese nombre ya existe | E |
| Añadir un formato | `npx playwright test --add-reporter=blob` | `dot`, `github`, `perfetto` | | Ver regla 1 | E |
| Unir partes de una suite | `npm run report:merge -- partes` | | Todos los `.zip` en esa carpeta | Crea una ejecución nueva terminada en `_unido`, con HTML, JUnit, JSON, resumen y los datos de Allure. Falla si no hay ningún test | E |

Suite dividida en una sola máquina, guardando cada parte antes de lanzar la siguiente:

```bash
npx playwright test --shard=1/2 --add-reporter=blob && mkdir -p partes && cp blob-report/*.zip partes/
```

```bash
npx playwright test --shard=2/2 --add-reporter=blob && cp blob-report/*.zip partes/
```

```bash
npm run report:merge -- partes
```

## 7. Config

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Otro archivo de configuración | `npx playwright test -c playwright.config.ts` | | | | A |
| Límite por test | `npx playwright test --timeout=60000` | | | No subirlo para ocultar problemas de sincronización | E |
| Límite de toda la suite | `npx playwright test --global-timeout=300000` | | | Los tests pendientes no se ejecutan | E |
| Omitir el login previo | `npx playwright test --no-deps` | `--project` | | saucedemo inicia sesión solo si hace falta | E |
| Carpeta de artefactos | `npx playwright test --output=otra-carpeta` | | | No está en `.gitignore` | E |
| Actualizar las capturas locales | `npx playwright test -g @visual --project=chromium -u` | `changed`, `missing`, `all` | `VISUAL=true` | Solo sirven en tu equipo. Las válidas se [generan en el CI](TESTING.md#regresión-visual) | E |

Los ajustes permanentes van en `env/<sitio>.env`; [.env.example](../../.env.example) explica todas las variables. Con `CI=true` se usan 4 workers y 2 reintentos, salvo que lo cambien `WORKERS` y `RETRIES`, se prohíbe `test.only` y un test intermitente hace fallar la ejecución.

## 8. Tools

Los comandos `flow:*` y `report:failures` están en la [guía de calidad](QUALITY.md).

| Propósito | Comando | Opciones | Requisitos | Riesgos y límites | Prueba |
|---|---|---|---|---|---|
| Grabar un recorrido | `SITE=saucedemo npm run record` | Una página: `-- /cart.html` | Pantalla | Con la sesión iniciada, si hay una guardada. Guarda en `recordings/`, que Git ignora: lo que teclees queda en claro, contraseñas incluidas | A |
| Crear un Page Object a partir de la página real | `SITE=saucedemo npm run new:page -- Cart /cart.html` | | Red | Propone solo localizadores fiables, indica los que ya existen y nunca sobrescribe. Las acciones las escribes tú | E |
| Crear un sitio | `npm run new:site -- miapp https://miapp.com` | `api`, `full` (Web y API) | | Sin opción, solo genera la parte Web | E |
| Comprobar el código | `npm run typecheck && npm run lint` | | | | E |
| Limpiar cachés | `npx playwright clear-cache` | `-c` | | No borra navegadores ni reportes | A |
| Borrar evidencias | `npm run clean` | | | **Irreversible:** borra todos los reportes y las sesiones | A |
| Ayuda | `npx playwright test --help` | | | | E |

## Etiquetas

Todo test lleva `@regression`. `npm run lint` rechaza etiquetas que no estén en la lista de `eslint.config.mjs`.

| Etiqueta | Cuándo usarla |
|---|---|
| `@smoke` | Comprobación rápida de que la aplicación responde |
| `@critical` | Su fallo bloquea una entrega |
| `@regression` | Suite completa |
| `@negative` | Entradas inválidas y accesos rechazados |
| `@e2e` | Flujo completo de usuario |
| `@a11y` | Accesibilidad |
| `@visual` | Aspecto comparado con una captura; solo se ejecuta en el CI y con Chromium |
| `@links` | Enlaces e imágenes rotos |
| `@performance` | Carga y velocidad de páginas, con límites |
| `@native` | App de Android o iOS |
| `@api` | Sin navegador |
| `@integration` | Flujo Web y API combinado (reservada) |
| `@auth`, `@shop` | Dominio funcional |

Para contar los tests de una etiqueta: `npm run test:list -- -g @smoke`.

Las etiquetas seleccionan tests; no describen su resultado. Un defecto conocido se marca con `knownDefect()` (`src/core/knownDefect.ts`), no con una etiqueta.
