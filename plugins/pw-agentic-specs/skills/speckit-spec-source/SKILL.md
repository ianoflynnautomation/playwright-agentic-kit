---
name: speckit-spec-source
description: >-
  Read a GitHub Spec Kit spec.md as the source of acceptance criteria: user stories,
  acceptance scenarios, FR/SC ids, clarification markers, withdrawn items. Use when
  /test-specify or the planner imports criteria and practices.specSource names this
  skill.
metadata:
  author: ianoflynnautomation
---

# Spec Kit as the spec source

A Spec Kit feature lives in `specs/<NNN-feature-name>/` in the application repository
(the kit's `{appSpecs}`). Read `spec.md` for criteria. `plan.md`, `research.md`,
`data-model.md`, `contracts/` and `tasks.md` describe the build: read them for context
(an API contract, a data rule), never as criteria.

## Where the criteria are

`spec.md` follows the Spec Kit template:

| Section                                                                     | What it gives the test spec                                                                                                            |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `## User Scenarios & Testing` → `### User Story N - <title> (Priority: P1)` | The journey and its priority. P1 stories are the first candidates for acceptance coverage.                                             |
| `**Acceptance Scenarios**:` → `1. **Given** …, **When** …, **Then** …`      | One observable behaviour each: the closest thing to an acceptance criterion. Keep the wording's meaning.                               |
| `### Edge Cases`                                                            | Candidate negative or boundary scenarios. Only those the spec answers are criteria; open questions are not.                            |
| `## Requirements` → `- **FR-001**: System MUST …`                           | The numbered functional requirements. These are the stable ids.                                                                        |
| `### Key Entities`                                                          | Vocabulary for the test spec. Not criteria.                                                                                            |
| `## Success Criteria` → `- **SC-001**: …`                                   | Measurable outcomes. Most are metrics (time, load, satisfaction) that belong to monitoring or a lower tier, not to an acceptance test. |
| `## Assumptions`                                                            | Context. An assumption the test relies on goes into the feature spec's Constraints.                                                    |

## Ids for `Covers:`

Acceptance scenarios have no ids of their own; requirements do.

1. When the repository keeps a traceability file that maps Spec Kit items to tracker issues
   (for example a check catalog or `traceability.md` beside the spec), cite the tracker id.
   That is the id the team reports on.
2. Otherwise cite the `FR-###` (or `SC-###`) the scenario proves. Say which user story and
   scenario number it came from in the Coverage row's note (`US1 scenario 2`).
3. Never invent an id. A scenario that proves no numbered requirement goes to Open
   questions as "needs an id".

Set `specCheck.requirementId` to match what the team cites, for example
`FR-\d{3}|SC-\d{3}` for Spec Kit ids, or the tracker's pattern.

## Not yet a criterion

- `[NEEDS CLARIFICATION: …]` inside a requirement or scenario: the criterion is open. Copy
  the question to the feature spec's `## Open questions` with the source line, and give it
  no Coverage row until it is answered.
- `## Clarifications` → `### Session YYYY-MM-DD` with `- Q: … → A: …` lines records answers
  from `/speckit.clarify`. An answer there settles the matching question; cite the session.
- A user story or requirement the spec marks withdrawn, removed, superseded, deferred or
  out of scope (a note, a strike-through, or a later Clarifications answer) is withdrawn.
  Skip it and list it in the report.

## Tier

Spec Kit does not say which test tier owns a requirement. Do not infer it from the
wording. `/test-plan` applies the repository's pyramid rule. Record only what the spec
states (for example "covered by the contract tests in `contracts/`").

## Checks before you finish

- Every Coverage row cites an id that appears in the source (or its traceability file).
- No row comes from `plan.md` or `tasks.md`.
- Each open `[NEEDS CLARIFICATION]` is an open question, not a criterion.
- Withdrawn items are listed in the report, not imported.
