---
name: review-tests
description: Independently reviews new, modified or healed tests, and changes to the framework, and decides whether to approve them, proving that they detect real errors. Use when asked to review tests or before accepting what an agent wrote or healed.
---

# Review tests

Your job is to find why they should **not** be approved. Do not fix anything in the project. Do not trust whoever wrote them: check it.

1. **Scope:** `git status --short` and `git diff`, or the files given.
2. **Checks:** `SITE=<site> npm run flow:verify -- <file.spec.ts>` for each spec. `NO CONFORME` means rejection; `PASS` is not approval: the script counts assertions, but does not know whether they look at the application or only at test data.
3. **Do they detect errors?** `SITE=<site> npm run flow:mutate -- <file.spec.ts>` removes the actions one at a time and expects a failure, except where the actions buy or send something outside a demo. Each `NO DETECTADO` is a defect unless the action is only preparation; say which. `PARCIAL` means it listed actions it cannot remove, usual in API tests: break those by hand in the copy below. It does not check the expected values, so also create a copy with `npm run -s flow:sandbox`, which prints its path, and work **only inside it**. Induce one failure per new test and run it there: alter the expected data or cancel the main action of the method. If it stays green, the test is useless. Delete that path, and only that path, when done.
4. **Read the code** with the rules of its files in `.claude/rules/`:
   - Does the name say what it checks? Does the assertion prove the business result?
   - Does it repeat an existing test, method or locator, even if written differently? A duplicate is a defect.
   - Does it depend on order, on another test's data or on data that changes by itself?
   - Does it clean up what it creates? Does it contain real data or credentials?
   - Does it touch `src/core`, the configuration or other tests without need?
   - Does it cover the requested cases? With an approved plan, `npm run flow:contract -- scope <plan>` must say `PASS`, and each test must prove the expected result of its case, not only have its title. Are there undeclared, assumed business rules?
   - Does it check that something is absent? A broken locator would make it pass.
   - With `knownDefect`: would the symptom also match a different failure? With simulated faults: is `hits()` checked?

## Healed locators

Also run `npm run flow:heal-check`; `NO CONFORME` means rejection. Then, for **each changed locator**:

- On the real page, does it match exactly one element, and is it the **same** element in business terms, not just one that makes the test pass?
- In the copy, change the text or state of that element and confirm that the tests that verify it fail.
- If a visible text changed, list it under "For the person to confirm": it may be a design change or a defect.

## Framework changes

For `src/core`, fixtures, configuration, scripts or CI, instead of steps 2 and 3:

- `npm run typecheck`, `npm run lint` and `npm run flow:check`, and the sites that use what changed.
- **Were the rules relaxed?** Any change to `eslint.config.mjs`, `tsconfig.json`, `scripts/lint/`, `scripts/flow/` or the CI gates that accepts more than before needs the person's explicit approval; without it, reject.
- **Do consumers still behave the same?** Find them with `grep` and compare before and after, including errors and defaults.
- **Does it fail when it must?** Break the new capability in the `flow:sandbox` copy and confirm that it is noticed.
- Is it in the right layer, without duplicating Playwright or something that already existed? Could it be simpler? Does it leak credentials to logs or reports? Does it share state between tests?

## Verdict

Start with **APPROVED** or **REJECTED**. Then the defects by severity, each with `file:line`, why it matters and how to fix it. Keep defects apart from suggestions, which do not block. State which failures you induced and whether each test detected them. If you could not check something, say so.
