# Reportes, estabilidad e integración continua

[English](../REPORTS_AND_CI.md) · **Español**

Qué deja cada ejecución y cómo se lanza en GitHub Actions y Jenkins. Vuelve al [README](../../README.es.md).

## Reportes

Cada ejecución guarda todo en `reports/<fecha>_<sitio>/`: reportes, capturas, vídeos y trazas. Nunca pisa las anteriores, y puede haber varias a la vez.

| Quiero… | Comando |
|---|---|
| Ver las ejecuciones guardadas | `npm run report:list` |
| Abrir el último reporte HTML | `npm run report:html` |
| Abrir Allure (requiere Java) | `npm run report:allure` |
| Saber qué tests son inestables | `npm run report:flaky` |
| Agrupar los errores de una ejecución, con sus evidencias | `npm run report:failures` |
| Ver el estado de la calidad de todos los sitios | `npm run -s report:quality` |

**Allure** se genera en un solo archivo, que se abre con doble clic. Además de los resultados muestra:

- **La causa de cada fallo:** entorno, pantalla que no cargó, resultado distinto del esperado, tiempo agotado, aspecto o defecto que parece corregido. Cada fallo cuenta en una sola.
- **La tendencia** entre ejecuciones, separada por cada combinación de sitios.
- **Los tests agrupados** por aplicación y funcionalidad, con su prioridad.

La causa sale del mensaje de error: orienta, pero no sustituye al diagnóstico.

La carpeta incluye también `junit.xml`, `results.json` y `summary.md`, un resumen en texto.

## Estabilidad

Un test **intermitente** es el que solo aprueba al reintentar. Los reintentos ayudan a diagnosticarlo, pero no lo dan por bueno:

- En CI hay 2 reintentos y un test intermitente hace fallar la ejecución.
- `summary.md` separa los tests estables de los intermitentes.
- `npm run report:flaky` compara las ejecuciones guardadas y encuentra los que cambian de resultado.
- `npm run test:stability` repite la suite 5 veces en orden aleatorio.

Los casos ya vistos están en [problemas conocidos](KNOWN_ISSUES.md).

Lo que demuestran los controles, y los límites conocidos, está en la [guía de calidad](QUALITY.md).

## Integración continua

Funciona en **GitHub Actions** y en **[Jenkins](JENKINS.md)**. Para otro CI, o para repetirlo en tu equipo, `npm run test:ci` ejecuta todos los sitios y une el reporte.

El workflow de GitHub se ejecuta en cada push a `main`, en cada pull request, cada noche y a mano desde la pestaña Actions, donde se puede elegir un sitio y un filtro.

| Job | Qué hace | Si falla |
|---|---|---|
| **Calidad** | Tipos, lint, arquitectura y localizadores duplicados, una sola vez, y calcula los jobs de test | Error de código o de configuración |
| **`<sitio>` (`<proyecto>`)** | API, Chromium, Firefox, WebKit, Android e iPhone, en paralelo | El paso indica la causa: el sitio no responde, no se instaló el navegador o falló un test |
| **Reporte unificado** | Une los resultados de todos los jobs | Ningún test ejecutado, o un problema al unir |
| **Historial nocturno** | En la ejecución nocturna, programada o a mano: guarda el historial y avisa | No se pudo leer o guardar el historial, o avisar |

- **Un sitio nuevo entra solo** en cuanto existe `tests/<sitio>/` con algún `*.spec.ts`, con los navegadores que indique su `BROWSERS`.
- **Reportes:** el artefacto `reporte-unificado` tiene el HTML y el Allure de todo. El resumen de la ejecución muestra los resultados por sitio y navegador y los tests más lentos. Los jobs que fallan suben además sus evidencias.
- **Credenciales propias:** secretos con el nombre del sitio delante, como `SAUCEDEMO_APP_USERNAME` y `SAUCEDEMO_APP_PASSWORD`. Cada job recibe solo los de su sitio.
- **Otras variables secretas:** un secreto `SAUCEDEMO_DOTENV` con líneas `CLAVE=valor`.
- **Otro ambiente:** se elige al lanzarlo a mano. Participan los sitios que tienen `env/<sitio>.<ambiente>.env`, y sus secretos llevan también el ambiente: `SAUCEDEMO_STAGING_APP_PASSWORD`.

### Ejecución nocturna

Cada noche, a las 07:17 UTC, se ejecutan todos los sitios del CI automático. GitHub puede retrasarla varias horas: el 27 de diciembre empezó a las 14:36 UTC.

- **Historial:** el resumen de la ejecución muestra las últimas 14 noches, los fallos nuevos, los que continúan, los tests inestables y los que tardan bastante más que antes. Se guardan 90 noches en el artefacto `historial-nocturno`.
- **Aviso:** una sola incidencia con la etiqueta `ejecucion-nocturna`. Se abre con el primer problema, añade un comentario solo si los problemas cambian y se cierra cuando todo vuelve a pasar. También avisa si un sitio no llegó a ejecutarse.
- **Lanzarla a mano:** en Actions, marca la casilla del historial nocturno en `main` y deja vacíos los demás campos. Con un sitio, ambiente o filtro no se guarda nada, porque parecería que faltan tests.
- **Cambiar la hora:** el `cron` de [playwright.yml](../../.github/workflows/playwright.yml), siempre en UTC.
- **Pausa automática:** en repositorios públicos, GitHub desactiva las ejecuciones programadas tras 60 días sin actividad. Se reactivan en Actions.
