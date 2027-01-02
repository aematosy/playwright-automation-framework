---
paths:
  - "src/sites/*/api/**/*.ts"
  - "tests/*/api/**/*.ts"
---

# API

- One method per endpoint in `api/*Service.ts`, without a leading slash. It returns the response without validating it: the test decides what to expect.
- Contracts in `api/models.ts` with zod; types are derived from them. A contract describes what the API must return, not whatever it returned today.
- In the test, check the status with `expectStatus`, the contract with `parseBody`, and compare the data sent with the data received.
- A new error case checks the status and, if the operation could have changed data, that it did not.
