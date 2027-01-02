# AI agents

**English** · [Español](es/AGENTS.md)

The team that explores, designs, writes, reviews and repairs tests in Claude Code. Back to the [README](../README.md).

**Whoever writes or repairs a test is never the one who approves it.** The agents answer in the language you write to them in.

## The team

```mermaid
flowchart LR
  O[orchestrator] -. coordinates .-> D
  O -.-> E
  O -.-> X
  Q[qa-lead: what is missing and what comes first] -.-> D
  Q -.-> F
  Z[New URL or feature] --> EX[explorer]
  EX --> D
  EX --> B
  N[The framework lacks something] --> E[framework-engineer]
  E --> V
  R[Requirement or screen] --> D[test-planner]
  G[TestFlow recording] --> I[flow-importer]
  D --> A[test-writer]
  A --> V[test-reviewer]
  I --> V
  F[Red test] --> X[failure-analyst]
  X -- LOCATOR --> H[test-healer]
  X -- APPLICATION --> B[Defect to report]
  H --> V
  V -- REJECTED --> C[Back to whoever wrote it]
  V -- APPROVED --> P[Test ready]
```

What each agent does, with an example, is in the [README](../README.md#the-team).

### Orchestrator and engineer

- **`orchestrator`** hands out the work and writes no code. Only one agent writes at a time, whoever writes does not approve, and it checks every delivery itself. It asks you about the important decisions. To have it lead a whole session: `claude --agent orchestrator`.
- **`framework-engineer`** changes the core, the fixtures, the settings, the scripts, the sites and the CI. It does not write business tests. It does not install dependencies or relax rules: if that is needed, it returns `NEEDS DECISION`.

## State of the quality

`/quality-status` answers two questions: how the tests are doing and what to do first. `qa-lead` checks the [quality report](QUALITY.md#state-of-the-quality) against the code and proposes five actions at most, each with its evidence. It writes no code.

## Approved plan

For work with several cases or screens, `test-planner` writes a plan in `plans/`, which Git ignores: scope, evidence, cases, files and permissions. **Nobody writes code until you approve it**, and your yes covers only that plan.

| `npm run flow:contract -- …` | When | What it checks |
|---|---|---|
| `check plans/x.md` | When the plan is finished | It is complete and no questions are left |
| `approve plans/x.md` | After your yes | Saves the plan and a snapshot of the project |
| `status plans/x.md` | Before writing | Nothing planned has changed since then |
| `scope plans/x.md` | At the end | Exactly what was approved changed, and each case has its test |

The command does not know who approves: using it only after your yes depends on the agents' instructions.

## PR review

`/review-pr 12` runs the [technical review](QUALITY.md#pull-requests) and adds what a script cannot judge: whether the tests prove anything and whether they repeat others.

## Rules per file type

`.claude/rules/` holds the rules for pages, tests, API, data and framework. Claude Code loads each one when it opens a file of that type.

## Test repair

`/heal-tests` fixes locators, never what a test checks. If the page shows wrong data, it does not repair: it reports the defect. That is the difference with Playwright's official *healer* (`npx playwright init-agents`), which can change expected values or mark the test with `test.fixme()` so that it is skipped.

`npm run flow:heal-check` enforces it: it rejects changes in tests, data, settings or core, changed or removed checks, and added `try`, `if`, `first()`, waits or timeouts. It does not know whether the new locator points to the right element: `test-reviewer` checks that, and you confirm any visible text that changes.

## Tools and MCP

The agents apply AI to a real browser, with three Playwright tools. Both MCP servers are in `.mcp.json`, headless and with the installed version. How to switch them on is in the [README](../README.md#playwright-mcp).

| Tool | What it allows |
|---|---|
| **Test MCP** (`playwright-test`) | Explore with the session already open, from the point where any test ends; debug a test stopped at its error with the page open |
| **Browser MCP** (`playwright`) | Explore a URL that is not yet a site of the project; simulate server errors, no network or an expired session |
| **Trace analyser** (`npx playwright trace`) | Read a failure that already happened: action, requests and state of the page |

The test MCP works with the site in `SITE`, from `.env` or from the terminal where you opened Claude Code.

Their work goes through the [quality checks](QUALITY.md#the-checks), plus these three commands:

| Command | What it does |
|---|---|
| `npm run flow:heal-check` | Limits a repair to the locators. Compares with the last commit |
| `npm run flow:contract` | Controls the [approved plan](#approved-plan) |
| `npm run flow:sandbox` | Creates a disposable copy to cause failures without touching the project |

## TestFlow recordings

`/import-flow recordings/my-flow.json` turns a [recording](QUALITY.md#testflow-recordings) into a test that reuses the existing pages.
