---
name: engineer-framework
description: Changes the framework itself (core, fixtures, configuration, reporters, scripts, new sites, authentication, CI) without breaking its architecture or its consumers. Use when asked to add a technical capability, onboard an application, refactor or fix the framework.
---

# Engineer the framework

Read first: `docs/ARCHITECTURE.md`, `.claude/rules/framework.md`, `scripts/lint/architecture.mjs`, and every file you will change **with all its consumers** (`grep -rn "<name>" src tests scripts playwright.config.ts .github`).

## 1. Is the change needed?

Stop at the first option that solves it:

1. Playwright, TypeScript or npm already do it. Check with `npx playwright test --help` or the installed types, not from memory.
2. The framework already does it, or a small extension of an existing function is enough.
3. Only one site needs it: it goes in that site, not in `src/core`.
4. Several sites need it, or it is purely technical: `src/core`.

No wrappers that only rename Playwright, no options nobody asked for, no empty folders, no code "for later".

## 2. Where it goes

| Change | Place |
|---|---|
| Technical capability for any application | `src/core/<capability>.ts`: small functions with types |
| Setting or environment variable | Schema in `src/core/env.ts`; default value there, site value in `env/<site>.env`; documented in `docs/CONFIGURATION.md` |
| New application | `npm run new:site -- <name> <url> [web\|api\|full]`, then complete what it generated |
| Saved session | `src/sites/<site>/session.ts` and `tests/<site>/auth.setup.ts`, like the existing sites |
| Something tests need prepared | `src/sites/<site>/fixtures.ts`, with cleanup if it creates data |
| Shared piece of an interface | `src/sites/<site>/components/` |
| Command | `scripts/`, exposed in `package.json`, without dependencies if Node is enough |
| Pipeline | `.github/workflows/playwright.yml`: extend its jobs, do not add another workflow without need |

Dependencies go one way: **tests → fixtures → pages, services and data → core**. The core knows no site, and a site knows no other site. `npm run lint` enforces it.

## 3. Change it safely

- **With an approved plan** in `plans/`, run `npm run flow:contract -- status <plan>` before writing and `-- scope <plan>` when finished. If either says `NO CONFORME`, stop and explain it.
- **Baseline first:** run the checks in step 4 for the affected sites before touching anything. If something is already red, report it; do not mix it with your change.
- Keep signatures and behaviour compatible. If that is impossible, list the consumers, update them all in the same change and say so.
- Strict types: no `any`, no `as` to silence an error, no `@ts-ignore`.
- Errors must say what failed and how to fix it, and never print credentials.
- Tests run in parallel: no mutable state shared between tests or workers.
- Everything must work locally and in CI, and without variables that only exist on your machine.
- Write comments, step names and messages in the language the repository already uses.

## 4. Prove it

```bash
npm run typecheck
npm run lint
npm run flow:check
npx prettier --check src tests scripts package.json "*.config.*"
SITE=<site> npx playwright test --project=chromium   # or --project=api
```

- **Regression:** run every site that uses what you changed; for `src/core`, `playwright.config.ts` or fixtures shared by all, that is every site. A site with `CI_AUTO=false` in its profile is a shared demo: read the notes in its `env/<site>.env` first and run only what your change affects.
- **The new capability works and fails when it must:** prove both in a copy made with `npm run -s flow:sandbox`. A check that never fails is worthless. Delete that path, and only that path, when done.
- **If you touched `new-site.mjs`,** generate a `web`, an `api` and a `full` site in the copy, and pass typecheck and lint.
- **If you touched the CI,** run its scripts locally, and say clearly what only GitHub can prove.
- **Documentation:** update the guide in `docs/` that covers it, or `README.md`, if the way of using the framework changed. If the agents must know the capability, propose the line for the affected skill.

## Return `NEEDS DECISION` for

A new or updated dependency; relaxing an architecture, lint or CI rule; removing or renaming something others use; a change that needs secrets or permissions; or a request that contradicts the architecture. Give the options, their cost and your recommendation.

## Deliverable

`DONE`, `NEEDS DECISION` or `NOT POSSIBLE`; which of the four options in step 1 you chose and why; files created and modified; consumers affected; the real output of each check, before and after; and what is not proven.
