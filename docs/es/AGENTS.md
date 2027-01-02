# Agentes de IA

[English](../AGENTS.md) · **Español**

El equipo que explora, diseña, escribe, revisa y repara pruebas en Claude Code. Vuelve al [README](../../README.es.md).

**Quien escribe o repara un test nunca es quien lo aprueba.** Los agentes responden en el idioma en que les escribas.

## El equipo

```mermaid
flowchart LR
  O[orchestrator] -. coordina .-> D
  O -.-> E
  O -.-> X
  Q[qa-lead: qué falta y qué va primero] -.-> D
  Q -.-> F
  Z[URL o función nueva] --> EX[explorer]
  EX --> D
  EX --> B
  N[Falta algo en el framework] --> E[framework-engineer]
  E --> V
  R[Requisito o pantalla] --> D[test-planner]
  G[Grabación de TestFlow] --> I[flow-importer]
  D --> A[test-writer]
  A --> V[test-reviewer]
  I --> V
  F[Test en rojo] --> X[failure-analyst]
  X -- LOCATOR --> H[test-healer]
  X -- APPLICATION --> B[Defecto para reportar]
  H --> V
  V -- REJECTED --> C[Vuelve a quien lo escribió]
  V -- APPROVED --> P[Prueba lista]
```

Lo que hace cada agente, con un ejemplo, está en el [README](../../README.es.md#el-equipo).

### Orquestador y engineer

- **`orchestrator`** reparte el trabajo y no escribe código. Solo un agente escribe a la vez, quien escribe no aprueba, y comprueba cada entrega por su cuenta. Las decisiones importantes te las pregunta. Para que dirija una sesión entera: `claude --agent orchestrator`.
- **`framework-engineer`** cambia el núcleo, las fixtures, la configuración, los scripts, los sitios y el CI. No escribe pruebas de negocio. No instala dependencias ni relaja reglas: si hace falta, devuelve `NEEDS DECISION`.

## Estado de la calidad

`/quality-status` responde a dos preguntas: cómo van los tests y qué hacer primero. `qa-lead` contrasta el [informe de calidad](QUALITY.md#estado-de-la-calidad) con el código y propone cinco acciones como máximo, cada una con su evidencia. No escribe código.

## Plan aprobado

Para trabajos con varios casos o pantallas, `test-planner` escribe un plan en `plans/`, que Git ignora: alcance, evidencia, casos, archivos y permisos. **Nadie escribe código hasta que lo apruebas**, y tu sí vale solo para ese plan.

| `npm run flow:contract -- …` | Cuándo | Qué comprueba |
|---|---|---|
| `check plans/x.md` | Al terminar el plan | Está completo y no quedan preguntas |
| `approve plans/x.md` | Tras tu sí | Guarda el plan y una foto del proyecto |
| `status plans/x.md` | Antes de escribir | Nada de lo planeado cambió desde entonces |
| `scope plans/x.md` | Al terminar | Se cambió justo lo aprobado y cada caso tiene su test |

El comando no sabe quién aprueba: que solo se use después de tu sí depende de las instrucciones de los agentes.

## Revisión de PR

`/review-pr 12` lanza la [revisión técnica](QUALITY.md#pull-requests) y añade lo que un script no puede juzgar: si los tests demuestran algo y si repiten otros.

## Reglas por tipo de archivo

`.claude/rules/` contiene las normas de páginas, tests, API, datos y framework. Claude Code carga cada una al abrir un archivo de ese tipo.

## Reparación de tests

`/heal-tests` corrige localizadores, nunca lo que un test comprueba. Si la página muestra un dato incorrecto, no repara: informa del defecto. Se diferencia en eso del *healer* oficial de Playwright (`npx playwright init-agents`), que puede cambiar valores esperados o marcar el test con `test.fixme()` para que se omita.

`npm run flow:heal-check` lo controla: rechaza cambios en tests, datos, configuración o núcleo, comprobaciones cambiadas o eliminadas, y `try`, `if`, `first()`, esperas o tiempos añadidos. No sabe si el localizador nuevo apunta al elemento correcto: eso lo comprueba `test-reviewer`, y los textos visibles que cambien los confirmas tú.

## Herramientas y MCP

Los agentes usan la IA sobre un navegador real, con tres herramientas de Playwright. Los dos MCP están en `.mcp.json`, en modo headless y con la versión instalada. Cómo activarlos está en el [README](../../README.es.md#mcp-de-playwright).

| Herramienta | Qué permite |
|---|---|
| **MCP de tests** (`playwright-test`) | Explorar con la sesión ya iniciada, desde el punto donde termina cualquier test; depurar un test parado en su error con la página abierta |
| **MCP de navegador** (`playwright`) | Explorar una URL que todavía no es un sitio del proyecto; simular errores del servidor, falta de red o sesión caducada |
| **Analizador de trazas** (`npx playwright trace`) | Leer un fallo que ya ocurrió: acción, peticiones y estado de la página |

El MCP de tests trabaja con el sitio de `SITE`, de `.env` o de la terminal donde abriste Claude Code.

Su trabajo pasa por los [controles de calidad](QUALITY.md#los-controles), y además por estos tres comandos:

| Comando | Qué hace |
|---|---|
| `npm run flow:heal-check` | Limita una reparación a los localizadores. Compara con el último commit |
| `npm run flow:contract` | Controla el [plan aprobado](#plan-aprobado) |
| `npm run flow:sandbox` | Crea una copia desechable para provocar fallos sin tocar el proyecto |

## Grabaciones de TestFlow

`/import-flow recordings/mi-flujo.json` convierte una [grabación](QUALITY.md#grabaciones-de-testflow) en un test que reutiliza las páginas existentes.
