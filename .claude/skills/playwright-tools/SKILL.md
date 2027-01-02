---
name: playwright-tools
description: How the agents of this project use Playwright's own AI tools - the test MCP (logged-in exploration, debugging a test paused on its error, locators), the browser MCP (new URLs, simulated faults, expired session) and the trace analyser. Use before exploring the application, writing locators, debugging a test or reading a trace.
---

# Playwright tools for agents

## Which one

| You need | Use |
|---|---|
| Explore a site of the project **already logged in** and with its fixtures | `playwright-test`: `planner_setup_page` |
| See a failing test **stopped at its error**, with the page open | `playwright-test`: `test_debug` |
| Run or list tests without parsing the terminal | `playwright-test`: `test_run`, `test_list` |
| A URL that is not yet a site of the project | `playwright`: `browser_navigate` |
| Server errors, no network, expired session | `playwright`: see **Provoke** |
| A failure that already happened, from its `trace.zip` | `npx playwright trace` |

`playwright-test` works with the site in `SITE`, from `.env` or from the terminal where Claude Code was started. Check it with `test_list`: if it lists another site, use the `playwright` server and log in with the site's test user, or ask for `.env` to be changed. Never change `.env` yourself. If a server is not available, use the copy from `npm run -s flow:sandbox`.

## Start from any state

`planner_setup_page` runs the **first test** of a file and leaves the page open where that test ends. Any existing spec is a starting point: nothing extra is needed.

```json
{ "project": "chromium", "seedFile": "tests/<site>/shop/product.spec.ts" }
```

Choose the spec whose first test ends closest to what you want to see. Without a `seedFile`, Playwright may create a file: always pass it.

## Observe

- `browser_snapshot` gives roles and names, which is what locators need; `browser_find` searches it without reading it whole. Use `browser_take_screenshot` only for appearance.
- `browser_console_messages` and `browser_network_requests` reveal errors the interface hides. Look at both after each important action.
- `browser_generate_locator` proposes a locator for an element. It is a proposal: check that it matches one element and follows `.claude/rules/pages.md`.
- `browser_verify_element_visible`, `browser_verify_text_visible` and `browser_verify_value` confirm an expectation before it is written in a test.

## Provoke

Use the **`playwright`** server for the first three rows: `playwright-test` lists those tools but answers `not found`. To start logged in there, run any test of the site once and load the session it saved: `browser_set_storage_state` with `.auth/<file>.json`. Never print that file.

In `playwright-test`, every action takes `intent`: one short phrase with the reason.

| Situation | Tool |
|---|---|
| Server error, empty or malformed answer, blocked resource | `browser_route` with `pattern`, and `status`, `body` or `abort`; then `browser_unroute` |
| No network | `browser_network_state_set` with `offline`, and back to `online` |
| Lost or expired session | `browser_cookie_clear` |
| Small screen | `browser_resize`, for example 390 × 844 |
| Dark mode, reduced motion, high contrast | `browser_emulate_media` |
| Double click, keyboard only | `browser_click` with `doubleClick`, `browser_press_key` |

## Read a trace

```bash
npx playwright trace open <trace.zip>
npx playwright trace summary
npx playwright trace actions --errors-only
npx playwright trace requests --failed
npx playwright trace snapshot <action-id>
npx playwright trace close
```

`snapshot` shows the page as it was at that action. Always finish with `close`. A trace may contain session headers: never copy them into a report.

## Do not use

- `generator_write_test`, `planner_save_plan`: they write files that skip this project's architecture and plans.
- `browser_run_code_unsafe`, unless no other tool can do it.
- `npx playwright init-agents`: it overwrites `.mcp.json` and adds agents that may change expectations or skip tests to make them green.
