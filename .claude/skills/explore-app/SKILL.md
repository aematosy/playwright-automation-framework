---
name: explore-app
description: Autonomous exploratory testing of a real application with the Playwright MCP - maps screens and flows, attacks them with the heuristics of an expert tester, reproduces what it finds and returns evidence and automation candidates. Use when asked to explore an app, find bugs, or learn a new application before testing it.
---

# Explore an application

The goal is **to learn what could be wrong and prove it**, not to walk through every screen. Load `playwright-tools` first.

## 1. Prepare

- Site or URL, area and **permissions**. Without explicit permission, in a system that is not a demo: no buying, deleting, sending, signing up or changing other people's data. In a shared demo, create only your own recognisable records and delete them.
- Never attack: no injections with harmful effects, brute force, load or access to other users' data. Checking that a role **cannot** do something with the site's test users is fine.
- What is known already: `SITE=<site> npx playwright test --list`, `grep -rn "knownDefect(" tests/<site>`, and previous reports in `plans/`. Do not report it again.
- Set a limit before starting: by default, 5 charters and 15 minutes.

## 2. Map

Go through the main screens and note, for each one: how to reach it, what the user achieves there, its forms and actions, and which requests it makes. Mark what has no test.

## 3. Choose charters by risk

Write each as *"Explore <area> with <technique> to discover <risk>"*. Risk is impact × likelihood: money, data loss, permissions and the main flow come first.

| Technique | What to try |
|---|---|
| **Data** | Empty, spaces only, limits ±1, very long, accents, emoji and other alphabets, zero, negative, decimals with comma, impossible dates, duplicates |
| **States** | Back and forward, reload halfway, two tabs, repeat an action, skip a step by URL |
| **Interruption** | Server error, empty list, slow answer, no network, expired session, double click while saving |
| **Consistency** | The same number on two screens, totals, counters, order, filters with no results, what is saved against what was typed |
| **Permissions** | URLs and actions of another role; direct entry without a session |
| **People** | Keyboard only, visible focus, error messages that say how to fix it, small screen |
| **Silence** | Errors in the console, 4xx or 5xx requests, or failures the interface does not mention |

**Interruption is not optional:** it is where most applications fail and what manual testing skips. Before finishing, try at least a server error, no network, an expired session and a double click on the most important action, or say in the report why not. Finishing early with time left means choosing another charter.

Follow what surprises you: a strange result deserves more than the next item on the list.

## 4. Confirm each finding

1. **Reproduce it twice**, the second time from a clean state.
2. Reduce it to the fewest steps.
3. Rule yourself out: simulated faults still active (`browser_route_list`), leftover data, or a wrong step.
4. Ask **who says it is wrong**: a requirement, a standard, the application contradicting itself, or only your opinion. Say which one.
5. Save a screenshot in `reports/exploration/<name>/`. Without personal data.

Close with a clean-up: remove simulated faults and delete only what you created.

## 5. Deliver

Write `plans/exploration-<site>-<area>.md` and summarise it in the reply:

- **Map:** screens and flows, with the ones that have no test.
- **Findings**, most serious first: title, severity (`HIGH`, `MEDIUM`, `LOW`), steps, expected and why, actual, evidence, and `CONFIRMED` or `SUSPICION`.
- **Worth automating:** at most 10 cases, by risk, with the cheapest level (API before Web). `test-planner` turns them into a plan.
- **Explored and fine**, and **not explored** with the reason. Silence must not look like approval.
- **Questions** for the person.

Application defects are reported, not fixed or hidden.
