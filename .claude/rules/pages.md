---
paths:
  - "src/sites/*/pages/**/*.ts"
  - "src/sites/*/components/**/*.ts"
---

# Pages and components

They know **how** to use the interface. What is expected is decided by the test.

- Take locators from the real page; never guess them. Order: role, label, placeholder, test id. No XPath, positions (`nth`, `first`, `last`) or generated classes.
- Locators are `private readonly` and are created in the constructor; one that depends on a parameter, or that a single method uses, may be in that method. Never repeat one that exists: `npm run flow:check` fails.
- A page defines `path` and `readyLocator`. After each screen change, call `waitUntilLoaded()` on the destination page: several screens may share test ids.
- Actions have business names and use `this.step`. Checks are called `expect…` and use retrying assertions.
- Elements in lists: one method with a parameter, filtered by exact name. Elements shared by several screens: a component.
- A page never calls the API or reads configuration. Register it in the `fixtures.ts` of its site.
