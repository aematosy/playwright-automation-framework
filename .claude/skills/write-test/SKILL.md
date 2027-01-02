---
name: write-test
description: Writes Web or API tests in this framework from defined cases, reusing pages, services, fixtures and data. Use when asked to write, extend or fix a test and there is no TestFlow recording.
---

# Write a test

First read the conventions in `docs/ARCHITECTURE.md`, a neighbouring spec and the classes you will use. Write test titles, step names and comments in the language the repository already uses.

## Reuse before creating

- Check in `src/sites/<site>/` whether the screen, service, fixture or data already exists. Add a method before a locator, and a locator before a class.
- Do not change the behaviour of a method other tests use, or `src/core`. If the framework lacks something, stop and say what: `framework-engineer` adds it.
- The architecture is enforced by `npm run lint`: no locators or `process.env` in tests, and no code from another site.

## Rules by file type

Before writing, **read the rules of the files you will touch**; do not assume they were loaded:

| You touch | Read |
|---|---|
| `src/sites/<site>/pages/`, `components/` | `.claude/rules/pages.md` |
| `tests/` | `.claude/rules/tests.md` |
| `src/sites/<site>/api/`, `tests/<site>/api/` | `.claude/rules/api.md` |
| `data/`, `fixtures.ts`, `session.ts` | `.claude/rules/data.md` |

For a new screen, `SITE=<site> npm run new:page -- <Name> <path>` writes a Page Object with locators checked on the real page; keep only those you use and add the actions. To find other locators, explore the page with the Playwright MCP, following the `playwright-tools` skill: `planner_setup_page` leaves you logged in where an existing test ends, `browser_generate_locator` proposes the locator and `browser_verify_*` confirms what you will assert. If your test fails, `test_debug` shows the page at the moment of the error. If the MCP is not available, use the disposable copy created by `npm run -s flow:sandbox`: it prints its path; enter it and write there a temporary spec with the fixtures of the site. It has no Git, so `flow:contract` does not work inside. Delete that path, and only that path, when done.

## With an approved plan

1. **Before writing:** `npm run flow:contract -- status plans/<name>.md`. If it says `NO CONFORME`, stop and report it: the project or the plan changed after the approval.
2. Do exactly what it says. If you need another file or a different case, stop and explain; never edit the plan or approve it yourself.
3. **When finished:** `npm run flow:contract -- scope plans/<name>.md` must say `PASS`.

## Framework tools

| Need | Use | Rule |
|---|---|---|
| Known application defect | `knownDefect(reason, symptom, check)` | The symptom is what is received (`Received: "…"`), not text already in the locator. Never use `test.fail()`: it also hides cleanup failures |
| Accessibility | `expectAccessible(page, known)` in `tests/<site>/accessibility.spec.ts` | Every new screen. Declare a violation as known only after confirming it on the page |
| Appearance | `expectSameLook(page, name)` with `@visual` | Fix dates and changing data. Never create or accept reference screenshots: the person approves them. For `flow:verify` use `VISUAL=true` |
| Broken links and images | `checkLinks(page)` with `@links` | Compare `broken` with `[]` |
| Load | `runLoad`, `expectWithin` in `tests/<site>/performance/` | Limits come from the requirements. Never add a host to `PERFORMANCE_HOSTS` yourself: the person authorises it |
| Page speed | `measureSpeed`, `expectFast` in `tests/<site>/performance/` | `GOOD_SPEED` unless the requirements say otherwise. Open the page through its Page Object |
| Native app | `app` fixture, in `tests/<site>/native/` | Screens go in `pages/` and use `getById` first |
| Server errors, no network, slowness | `simulateFault`, `holdRequests` | Always check `hits()` |

## Finish

```bash
SITE=<site> npm run flow:verify -- <file.spec.ts>
```

It must end in `RESULTADO: PASS`. Then prove that the test notices when something is missing:

```bash
SITE=<site> npm run flow:mutate -- <file.spec.ts>
```

It removes one action at a time and expects the test to fail. For each `NO DETECTADO`, add the missing check or explain why the action is only preparation. `PARCIAL` lists actions it cannot remove because the test uses what they return, usual in API tests: make sure an assertion depends on each one. `NO VERIFICADO` proves nothing: read the reason. If no action can be removed, break the main ones by hand in a copy from `npm run -s flow:sandbox`, and delete it when done. It repeats the actions on the real site: do not run it outside demo sites if they buy or send anything.

Then run the whole site in Chromium (Web) or `api`. If a test fails because the application does not do what is expected, **do not change the expectation to make it pass**: report the possible defect.
