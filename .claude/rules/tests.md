---
paths:
  - "tests/**/*.ts"
---

# Tests

They say **what** is checked.

- Import `test` and `expect` from the fixtures of the site. No locators, `process.env` or conditions. A loop is fine only if the error says which element failed.
- Each test is independent, creates what it needs and checks a **result**, not just that the page loads.
- To check that something is absent (`toBeHidden`, `toHaveCount(0)`), also prove that the same locator finds it when present, or check an element that always exists: a broken locator makes absence pass.
- Retrying assertions. No fixed waits, `networkidle`, `force`, retries, extended timeouts, `only`, `skip` or `fixme`.
- No credentials or personal data: use `appCredentials()`, `requiredEnv()`, factories or `data/`.
- Tags: only those declared in `eslint.config.mjs`. Titles say the business behaviour, in the language the repository already uses.
- If the application does not do what is expected, do not change the expectation: report the possible defect.
