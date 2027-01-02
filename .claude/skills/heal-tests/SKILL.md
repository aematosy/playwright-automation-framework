---
name: heal-tests
description: Repairs tests broken by an interface change, from diagnosis to independent review, without ever weakening what they verify. Use when asked to heal, repair or fix red tests or broken locators.
---

# Heal tests

A test that turns green by checking less is worse than a red one: it hides the defect it found. **The test defines what is checked; healing only changes how the page is reached.**

## Process

The main conversation or the `orchestrator` coordinates.

| Step | Agent | Continue only if |
|---|---|---|
| 1. Diagnose | `failure-analyst` | The category is `LOCATOR` |
| 2. Repair | `test-healer` | It returns `HEALED` |
| 3. Review | `test-reviewer` | It returns `APPROVED` |

- **Before starting**, `git status --short` must show no pending changes in `src/` or `tests/`: the gate compares with the last commit. If there are any, ask the person what to do with them.
- **Other categories are not healed.** `APPLICATION`: report the defect; propose `knownDefect` only if the person wants to accept it for now. `ENVIRONMENT`: say what to restore. `TEST` or `DATA`: propose the fix and, if the person agrees, use `test-writer`; if the cause is in the framework itself, use `framework-engineer`.
- **If the reviewer rejects,** return the defects to `test-healer`. After two rounds, stop and explain.
- **Check the end yourself:** `npm run flow:heal-check` and `git status`.
- **Finish** with a table of each locator before and after, and why it is the same element. If a visible text changed, ask the person whether the change was intended. Do not commit unless asked.

## Repair

For `test-healer`:

1. Run `test_debug` with the failing test (`playwright-tools` skill): it stops at the error with the real page open. Find the element with `browser_snapshot`; `browser_generate_locator` proposes the new locator. Confirm the cause: it must be the **same element in business terms** (same purpose, same place in the flow), it must work, and there must be only one match.
2. **Refuse** and return `NOT HEALED`, without changing files, if:
   - the page shows wrong data, a wrong state or an error, or the action no longer works;
   - the element is gone and nothing serves the same purpose;
   - there are several candidates and no evidence to choose one;
   - the repair needs changes in tests, data, configuration, `src/core` or an assertion.
3. Fix the locator **where it is defined**, once. Order: role, label, placeholder, test id. No positions, generated classes, `or()`, conditions, waits, timeouts or `try/catch`. Never widen a locator so that it matches more.
4. Check:

   ```bash
   npm run flow:heal-check
   SITE=<site> npm run flow:verify -- <file.spec.ts>
   ```

   Both must end in `RESULTADO: PASS`. Then run the whole site in Chromium: other tests use the same class.
5. If the test now fails further on, that is a new failure: start again from 1. It may be the defect that the broken locator was hiding.

Return `HEALED` or `NOT HEALED`, each locator before and after with `file:line`, the evidence that it is the same element, visible texts that changed, and the real output of both checks.
