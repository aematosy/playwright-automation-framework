---
paths:
  - "src/sites/*/data/**"
  - "src/sites/*/fixtures.ts"
  - "src/sites/*/session.ts"
---

# Data, fixtures and sessions

- Factories return new and unique data on each call: tests run in parallel.
- Whoever creates data deletes it in the same fixture, whether the test passes or fails, and only what it created.
- Fixtures are small and are requested by name. An action of a test is not a fixture.
- Nothing mutable is shared between tests. With `scope: 'worker'`, only read-only data or data of that worker.
- No real credentials, tokens or personal data. API tests must not open a browser.
