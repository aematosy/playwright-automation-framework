---
name: autopilot
description: From a URL, a requirement or a feature to reviewed tests, with a single approval from the person - explores the application, designs the plan, writes the tests, proves they detect errors and reviews them. Use when asked to test an application or a feature end to end with the least intervention.
---

# Autopilot

One goal in, proven tests out. The person decides **once**, on the plan; everything else advances on evidence, not on opinions. The main conversation or the `orchestrator` coordinates, with the rules of the `orchestrate` skill.

| Stage | Who | Goes on only if |
|---|---|---|
| 1. Understand | You | The site, the scope and the permissions are clear |
| 2. Prepare the site | `framework-engineer`, only if it does not exist | Its tests pass and `test-reviewer` returns `APPROVED` |
| 3. Explore | `explorer` | There is a report with a map, findings and candidates |
| 4. Plan | `test-planner`, with that report | `flow:contract -- check` in `PASS` |
| **5. Approve** | **The person** | An explicit yes to that plan; then you run `flow:contract -- approve` |
| 6. Write | `test-writer`, one domain at a time | `flow:verify` in `PASS` |
| 7. Prove | You: `flow:mutate` on each new spec, where its actions may be repeated | `PASS`, or each `NO DETECTADO` explained; with `PARCIAL`, or when no action can be removed, the reviewer breaks them by hand |
| 8. Review | `test-reviewer` | `APPROVED`; after two rejections, stop |
| 9. Close | You | `flow:contract -- scope` in `PASS` and the whole site is green |

## Rules

- **Ask everything at once**, in stage 5: the plan, the open questions, the findings and the permissions, with your recommendation. Before that, ask only if you cannot start: no URL, no test user, or a system that is not a demo.
- **Creating the site and its session is part of the request**; installing dependencies, real credentials, commits and pushes are not.
- **A red test is information.** `failure-analyst` decides the cause. `LOCATOR` goes to `test-healer`; `APPLICATION` is a finding for the person. Never lower an expectation to move on.
- **Say where you are** at the start of each stage, in one line.
- If a stage cannot be completed, deliver what is proven and say what is missing. Half a suite that detects errors is worth more than a complete one that does not.

## Deliver

In the person's language, starting with the result: what is now protected; defects found in the application, most serious first; the real output of stages 6 to 9; what was left out and why; and the single next step you recommend.
