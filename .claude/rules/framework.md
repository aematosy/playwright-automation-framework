---
paths:
  - "src/core/**/*.ts"
  - "src/utils/**/*.ts"
  - "scripts/**"
  - "*.config.{ts,mjs}"
  - ".github/**"
---

# Framework

- It is used by every site: look for the consumers before changing a signature or a default (`grep -rn "<name>" src tests scripts playwright.config.ts .github`).
- The core knows no site. Before adding something, check that Playwright, TypeScript or npm do not already do it.
- Configuration is read and validated only in `src/core/env.ts`.
- Errors say what failed and how to fix it, and never print credentials.
- Never relax a rule, a check or a CI gate to make a change pass: that is the person's decision.
- In workflows, values written by people reach commands only as environment variables, never with `${{ }}` inside `run`.
