# Arquitectura y convenciones

[English](../ARCHITECTURE.md) · **Español**

Cómo se organiza el código y qué reglas se comprueban solas. Vuelve al [README](../../README.es.md).

**El test define qué se comprueba, el Page Object o servicio cómo se interactúa, y la fixture prepara lo necesario.**

```mermaid
flowchart LR
  subgraph T["tests/sitio"]
    W["Specs Web"]
    A["Specs API"]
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

Las dependencias van en un solo sentido y `npm run lint` lo comprueba, también en CI. Falla si:

- el núcleo usa un sitio, o un sitio usa código de otro;
- un servicio o un componente usa páginas, o una página llama a la API;
- un test contiene localizadores, usa otro sitio u otro test, o lee `process.env`;
- un archivo de `src/` o `tests/` queda fuera de estas capas o no es `.ts`.

Estas reglas no se pueden desactivar con comentarios: están en `scripts/lint/architecture.mjs`, a la vista de todos.

## Carpetas

```text
env/                     Un perfil por sitio y, si hace falta, por ambiente
src/core/                Núcleo común
  env.ts                 Configuración validada con zod
  BasePage.ts            Acciones con pasos visibles en los reportes
  BaseComponent.ts       Base de componentes reutilizables
  fixtures.ts            Cliente de API, app nativa y evidencias de los fallos
  session.ts             Vigencia de las sesiones guardadas
  api.ts                 Comprobación de estado HTTP y contratos
  accessibility.ts       Comprobación de accesibilidad con axe
  visual.ts              Comparación con capturas de referencia
  faults.ts              Simulación de fallos del servidor
  performance.ts         Perfiles de carga y límites
  pageSpeed.ts           Lo que tarda una página en mostrarse y reaccionar
  native.ts              Apps de Android e iOS con Appium
  links.ts               Enlaces e imágenes rotos
  locatorHints.ts        Elementos parecidos cuando un localizador no encuentra nada
  knownDefect.ts         Defectos conocidos, con aviso cuando se corrigen
  run.ts                 Carpeta propia de cada ejecución
  redactReporter.ts      Oculta credenciales en los reportes
  summaryReporter.ts     Resumen con los tests intermitentes
src/utils/               Datos únicos para cada test
src/sites/<sitio>/       Páginas, componentes, servicios, datos y fixtures de cada sitio
tests/<sitio>/           Specs Web; los de API van en api/, los de carga y velocidad en performance/, las apps en native/ y las capturas en capturas/
scripts/
  new-site.mjs           Generador de sitios; new-page.mjs crea un Page Object a partir de la página real
  record.mjs             Graba un recorrido con los ajustes y la sesión del sitio
  demo-server.mjs        API y página locales para los ejemplos de rendimiento
  report.mjs             Consulta de ejecuciones guardadas
  quality.mjs, usage.mjs Estado de la calidad y código que ningún test usa
  history.mjs            Historial nocturno; nightly-issue.mjs abre y cierra la incidencia
  ci-matrix.mjs          Jobs de CI, a partir de tests/
  check-site.mjs         Comprueba que el sitio responde
  site-env.mjs           Lee la configuración de un sitio; ci-dotenv.mjs carga sus secretos en CI
  lint/                  Reglas de arquitectura
  flow/                  Controles de calidad de los tests y comparación de grabaciones
.claude/                 Agentes, skills y reglas por tipo de archivo
playwright.config.ts     Navegadores, reportes y evidencias; playwright.merge.config.ts une los del CI
.mcp.json                MCP de Playwright para los agentes
docs/                    Guías en inglés; en español, en docs/es/
```

## ¿Por qué Page Object Model y no Gherkin?

- Todo el equipo es técnico: Gherkin añade una capa (feature y step definitions) sin aportar valor.
- Playwright Test ya ofrece fixtures, etiquetas, pasos, paralelismo y reportes; Cucumber los pierde o los duplica.
- Page Objects y fixtures dan tipado fuerte y refactorización segura. Los pasos legibles se consiguen con `test.step`.

## Convenciones

- **Localizadores:** `getByRole`, después `getByLabel` o `getByPlaceholder`, y `getByTestId` cuando el rol o el nombre no son estables.
- **Rutas:** sin barra inicial (`./carrito`, `pedidos/1`), para que funcionen también en una subruta. El lint lo comprueba; los `path` de las páginas sí pueden llevarla.
- **Aserciones:** las que reintentan (`toHaveText`, `toHaveCount`, `expect.poll`), en lugar de leer un texto y compararlo después.
- **Tarjetas y filas:** se filtran por nombre exacto.
- **Etiquetas:** `@smoke`, `@critical`, `@regression`, `@negative` y [otras](COMMANDS.md#etiquetas). El lint rechaza las no declaradas.
- **Idioma:** el README y las guías están en inglés y en español, y se cambian a la vez. Los títulos de los tests, los pasos de los reportes y los comentarios del código están en español.

Antes de subir cambios:

```bash
npm run typecheck && npm run lint && npm run flow:check
```

Son los controles del job **Calidad** del CI. Si tienes `SITE` en `.env`, `flow:check` solo revisa ese sitio; el CI los revisa todos. Con la rama lista, `npm run flow:pr -- --head mi-rama` la revisa antes de abrir el PR.
