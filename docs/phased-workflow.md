# Phased, spec-driven acceptance testing

The core plugin offers two ways to turn requirements into acceptance tests. They share
one feature spec, the same agents, the same hooks and the same approval mark
(a record in `paths.approvals`), so a team can switch between them on any feature.

| Way           | Commands                                                                              | Suits                                                                                |
| ------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| One session   | `/cover-spec`, then `/resume-spec`                                                    | One person covering one feature, start to finish                                     |
| Phased (here) | `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate` | Teams that review each artifact, hand phases between people, or already use Spec Kit |

## The phases

Each phase is one command. It reads its input from files, writes one artifact, and stops.
Nothing depends on the previous conversation, so a phase can run days later, in another
session, or by another person.

| Phase             | Reads                                   | Writes                                                              | Agents                | Gate before the next phase                    |
| ----------------- | --------------------------------------- | ------------------------------------------------------------------- | --------------------- | --------------------------------------------- |
| `/test-specify`   | A product spec, requirement ids or text | Feature spec: Coverage rows, Constraints, Open questions            | none                  | Review the spec diff                          |
| `/test-plan`      | Feature spec, user's answers            | Clarifications; proposed `####` blocks, Rejected, Held              | planner               | Choose which titles to approve                |
| `/test-tasks`     | Feature spec, `approve:` titles         | Approval records for named scenarios; `{featureTasks}/<feature>.md` | none                  | Review the task list                          |
| `/test-implement` | Task list                               | Tests and page objects (by the writers); evidence in the task list  | generator, API tester | None: validation follows                      |
| `/test-validate`  | Task list, feature spec, changed files  | Verdict, review findings and coverage gaps in the task list         | reviewer              | `passed`, or reopened tasks go back to step 4 |

Approval is explicit and recorded in `paths.approvals`: `/test-tasks <feature> approve: <id>;
<id>` (or `approve: all proposed`). Nothing else approves a scenario, and the generator
and API tester refuse a block without a record, or one edited since. Clarify answers are recorded in the
user's own words under `## Clarifications`; an answer never rewrites an existing oracle.

The task list (`paths.featureTasks`, default `specs/tasks/<feature>.md`) is the phased
flow's working file: tasks, each writer's evidence, and every validation verdict. Commit
it with the tests, or keep it out of git; the feature spec stays the record either way.

## With Spec Kit in the application repository

Spec Kit (`specify → clarify → plan → tasks → implement`) is a code-delivery loop. Use it
for the product; use these phases for its acceptance tests:

1. The product spec is the input. Point `/test-specify` at the Spec Kit `spec.md` (its
   "Acceptance Scenarios" and requirement ids) or at the check catalog that lists each
   criterion with its id. `Covers:` cites the same id, so traceability runs from the
   product spec to the test.
2. Do not run `/speckit-implement` for acceptance tests. It skips the browser rehearsal,
   the red run and the repeat run that the writers enforce.
3. Do not copy the product spec into this repository. The feature spec holds only what the
   acceptance suite needs: criteria, constraints, scenarios and their oracles.
4. A criterion the product spec assigns to a lower tier stays a recommendation for the
   application repository; the planner records it under `## Rejected`.

## Why this shape

Large engineering organisations publish fairly consistent advice on end-to-end tests, and
the phases follow it:

- **Keep the end-to-end layer thin.** Google's testing guidance favours many small tests
  and few end-to-end ones ("Just Say No to More End-to-End Tests", Google Testing Blog,
  2015), and Microsoft's "shift left" model pushes most checks to fast, isolated tests.
  Here, the planner's pyramid rule sends lower-tier criteria back to the application.
- **Specify by example, before the test.** Acceptance criteria written as concrete
  examples, agreed before implementation (acceptance test-driven development,
  specification by example), are the common source for the product and its tests. Here,
  `/test-specify` takes them from the product spec, and `/test-plan` turns them into
  reviewed scenarios with an independent oracle.
- **Trace every test to a requirement.** Each block's `Covers:` names the criterion, and
  `spec:check` keeps titles and tests in step and writes the coverage map.
- **Review tests like code, and prove they can fail.** The writer's red run, the repeat
  run, and the read-only reviewer in `/test-validate` are those gates.
- **Treat flakiness and product defects separately.** A failure is classified before
  repair; an application defect is held and reported, never hidden by changing a test.

Spec-driven development with coding agents (GitHub Spec Kit, Kiro's requirements, design
and tasks files) is recent, and there is no settled industry standard for its test phase
yet. What the phases add is the part those loops leave out for acceptance tests: a human
approval gate per scenario, an oracle that does not come from the app, and evidence that
each test can fail.

## Choosing

- Start with `/cover-spec` when one person owns the feature and wants it done in one sitting.
- Use the phases when the plan is reviewed by someone else (a product owner approving
  scenarios, a lead approving tasks), when work crosses sessions or people, or when the
  product spec already comes from Spec Kit.
- Mixing is fine: `/cover-spec` can plan and approve, and `/test-tasks` plus
  `/test-implement` can finish the work later.
