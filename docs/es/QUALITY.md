# Calidad de los tests

[English](../QUALITY.md) · **Español**

Cómo saber si un test merece confianza. Vuelve al [README](../../README.es.md).

## Los controles

| Comando | Qué hace |
|---|---|
| `npm run flow:verify -- <archivo.spec.ts>` | Tipos, lint, duplicados, patrones prohibidos, credenciales, tres ejecuciones seguidas y que cada test compruebe un resultado |
| `npm run flow:mutate -- <archivo.spec.ts>` | Quita las acciones de un test, una a una, y espera que falle. Si sigue pasando, el test no demuestra que esa acción funcione. Las que no puede quitar, porque el test usa lo que devuelven, las lista y el resultado es `PARCIAL` |
| `npm run flow:check` | Falla si hay localizadores duplicados. También se ejecuta en CI |
| `npm run flow:pr` | Hace la [revisión técnica de un pull request](#pull-requests) |
| `npm run flow:plan -- <grabacion.json>` | Compara una [grabación](#grabaciones-de-testflow) con los Page Objects |
| `npm run -s report:quality` | Reúne el [estado de la calidad](#estado-de-la-calidad) |
| `npm run report:failures` | Agrupa los errores de una ejecución y señala sus evidencias |

`flow:verify` y `flow:mutate` repiten las acciones del test: fuera de una demo, no los uses si compran, borran o envían algo. `flow:mutate` trabaja en una copia desechable del proyecto y no comprueba si los valores esperados son correctos.

**Un ejemplo.** En [toolshop](../../tests/toolshop) se introdujeron 35 errores a propósito, y los tests detectaron los 35.

## Estado de la calidad

`npm run -s report:quality` no ejecuta ningún test. Informa de:

- **Cobertura:** tests por sitio y tipo, y páginas o acciones que no usa ningún test.
- **Defectos conocidos:** dónde están, desde cuándo y si seguían abiertos la última noche.
- **Historial nocturno y CI:** tendencia, tests inestables o más lentos, y tests nuevos, renombrados o eliminados.

**No da un porcentaje de cobertura:** el framework no conoce las pantallas que nadie ha automatizado, y que un test use una acción no demuestra que compruebe su resultado.

## Pull requests

`npm run flow:pr -- 12` revisa un pull request y deja el informe en `reports/pr/`. Con `--head mi-rama` revisa una rama local antes de abrirlo.

- **Bloqueante:** tipos, lint, arquitectura, formato, duplicados, esperas fijas, credenciales, archivos privados o CI en rojo.
- **Lo decide una persona:** cambios en reglas, dependencias, CI o capturas, y comprobaciones eliminadas.
- **Hasta dónde llegó:** estático, CI y ejecución local, siempre sobre un commit concreto.
- **No muestra el texto de los errores**, solo el archivo, la línea y la regla: podría contener una credencial.
- **No ejecuta el código del pull request**, y lo comprueba con las reglas de la rama base, no con las que traiga. Con `--run` sí ejecuta sus tests en tu equipo: úsalo solo si confías en el autor.

## Grabaciones de TestFlow

Exporta el flujo como JSON desde el Runner y guárdalo en `recordings/`, que Git ignora porque puede llevar datos reales.

```bash
SITE=saucedemo npm run flow:plan -- recordings/mi-flujo.json --live
```

Indica si cada paso **existe**, es **dudoso** o es **nuevo**. No escribe nada.

- `--live` repite la grabación en un navegador para comprobar cada localizador. **Ejecuta de verdad las acciones**: no lo uses si compran, borran o envían algo. Sin esa opción es menos preciso.
- Los selects personalizados y los atajos de teclado no se repiten con `--live`: el plan se detiene ahí y lo indica.

## Límites conocidos

| Límite | Impacto |
|---|---|
| Los sitios de ejemplo son públicos | Si uno se cae, el CI queda en rojo; el paso previo lo señala |
| Las trazas no se pueden ocultar | Un test que escribe la contraseña debe llevar `trace: 'off'` |
| Las apps nativas no se ejecutan en el CI, que no tiene dispositivo | Solo se han ejecutado en un simulador de iPhone y un emulador de Android |
