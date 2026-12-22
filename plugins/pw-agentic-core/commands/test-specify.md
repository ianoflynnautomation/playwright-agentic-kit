---
description: >
  Phased flow, step 1 of 5: copy a product spec's acceptance criteria into a
  feature spec's Coverage and Constraints. Writes no scenario and no test.
argument-hint: <feature-slug> [product spec path | requirement ids | description]
disable-model-invocation: true
context: fork
---

# Specify acceptance criteria

Values in `{braces}` come from `agentic.config.json` at the repository root. Read it before you start. The placeholders are listed under "Repository configuration" in the shared agent policy (`references/policy.md` in the `agentic-testing` skill).

The phased flow is `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`. Each step reads its input from files, writes one artifact, and stops so a person can review it. `/cover-spec` is the same work in one session.

This step writes the requirement half of `{featureSpecs}/<feature>.md`: the header, the `## Coverage` rows, the `## Constraints` bullets, and `## Open questions`. It answers "what must be true", never "how we test it".

You MUST NOT write a `####` block, a title under `## Scenarios`, a `Status:` line, an `Oracle:`, or any test, page object, fixture or mock. You MUST NOT spawn an agent. Do not commit or push.

Read and follow the shared agent policy (load the `agentic-testing` skill) and the `{conventionsSkill}` skill.

## 1. Argument

The first word of `$ARGUMENTS` is the feature slug: one word, the basename of `{featureSpecs}/<slug>.md`. The rest is the source:

- A repository-relative path to a product spec, usually under `{appSpecs}` (for example a Spec Kit `spec.md` with "Acceptance Scenarios", or a check catalog that lists each criterion with its id).
- One or more requirement ids.
- A plain description of the behaviour.

With no source: when the feature spec exists, reconcile it against the sources on its **App spec** and **Requirements** lines. When it does not exist, stop and ask for a source.

## 2. Read

- `{featureSpecs}/<slug>.md`, if it exists.
- The source, and the files its header points to.
- The `{specSource}` skill, when it is set: it says where this repository's spec format (for example Spec Kit or OpenSpec) keeps acceptance criteria and their ids, and what marks one withdrawn. When it is `null`, read the source by its own headings.
- `{specTemplates}/feature-spec.md` and `{specTemplates}/README.md`.

## 3. Extract the criteria

A criterion is one acceptance criterion with its own requirement id, as the source names it (an issue such as `#142`, or the acceptance id the repository uses for `Covers:`; `specCheck.requirementId` gives its pattern when set).

- Never invent an id. A criterion without one goes to Open questions as "needs an id", and gets no Coverage row.
- Skip criteria the source marks withdrawn, superseded or out of scope. List them in the report.
- When the source states that a lower tier owns a criterion, record that; do not judge the tier yourself. The planner applies the pyramid rule in `/test-plan`.
- Keep the source's meaning. Do not add a rule, a value or an edge case the source does not state.

## 4. Write the feature spec

When it does not exist, copy `{specTemplates}/feature-spec.md`, remove its HTML comments and sample rows, and keep the headings. Fill the header lines you can verify: **App spec** (the source path), **Requirements**, **Slice** (`{featureTests}/<slug>/`), **Agent seed** (`{seedSpec}`). A value you cannot verify, such as the seeded-data module, becomes an open question; write `<unknown: Q<n>>` in its place.

Then, for each new criterion:

- Coverage: add ``| `<id>` | not tested |``, or `App repo` when the source assigns it to a lower tier. Never change an existing row's **Owned by**.
- Constraints: add one bullet with the rule in visitor or client language, faithful to the source, ending with ``(`<id>`)``. Do not reword an existing bullet.

Under `## Open questions` (create it after `## Constraints` when missing), add one line per question:

`- Q<n> (open): <question> · Source: <path or id> · Asked: YYYY-MM-DD`

Ask when an expected value has no published source (no oracle), when two sources disagree (quote both), when a criterion has no id, or when the seed data a criterion needs is unknown. An existing constraint that the source contradicts is a question, not an edit.

## 5. Check and stop

Run `{specCheck} -- --feature <slug>` when the shell allows it, and record `[PASS]`, `[FAIL]` or `[NOT RUN]`.

Report:

- The spec path, and whether it was created or updated.
- Each criterion added, with its id and Coverage value.
- Criteria skipped, and why.
- Open questions.
- The check result.
- Next step: review the spec diff, then run `/test-plan <slug>`, with answers to any open question after the slug.

**This step records what must be true. It plans nothing and tests nothing.**
