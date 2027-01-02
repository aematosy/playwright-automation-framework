---
name: create-tests
description: End-to-end process to get automated tests from a TestFlow recording, a requirement, a screen or an endpoint. Coordinates the planning, writing and review agents, and does not finish until the review approves. Use when asked to automate a feature or create tests from start to finish.
---

# Create tests from start to finish

The main conversation or the `orchestrator` coordinates. The other agents do not launch agents or ask the person questions.

| Step | Agent | Deliverable |
|---|---|---|
| 0. Explore, only if the area is new or unknown | `explorer` | Map, findings and candidate cases |
| 1. Plan | `test-planner` | Cases, or a plan in `plans/` with `flow:contract -- check` in PASS |
| 2. Write | `flow-importer` with a recording; `test-writer` without | Code, and `flow:verify` in PASS |
| 3. Review | `test-reviewer` | APPROVED, or a list of defects |

## Rules

- **Before step 1**, find out the site (`SITE`). If it does not exist, propose creating it with `npm run new:site` and wait for an answer.
- **After step 1**, show the cases or the whole plan, and ask for confirmation, unless you were already told to continue without asking. After the yes, and only then, run `npm run flow:contract -- approve plans/<name>.md`. That yes covers only that plan; do not ask again for the same thing.
- **If the plan stops being valid** (`status` or `scope` in `NO CONFORME`), do not force it: correct the work or show the person what changed and approve again. `--keep` if work on the plan had begun; `--restart` if the changes are someone else's.
- **Without a plan:** a recording of a single flow, or one or two simple cases, do not need one.
- **Permissions:** if a case creates, deletes, buys or sends anything in a system that is not a demo, do not continue without an explicit yes.
- **One at a time:** never run two writing agents on the same site at once; they edit the same classes.
- **The writer does not approve.** Give the reviewer the changed files and the cases, not the writer's opinion.
- **If the writer needs something the framework lacks,** send that part to `framework-engineer` first.
- **If the reviewer rejects,** send the defects back to the agent that wrote the code. After two rounds without approval, stop and explain what is left.
- **Check the end yourself:** run `flow:verify`, `flow:mutate`, `flow:contract -- scope` if there is a plan, and look at `git status`. An agent's report is not proof.

## Final summary

In the person's language: cases covered and not covered, files created and modified, what was reused, assertions the person must confirm, possible application defects, and the real result of each check. Do not commit unless asked.
