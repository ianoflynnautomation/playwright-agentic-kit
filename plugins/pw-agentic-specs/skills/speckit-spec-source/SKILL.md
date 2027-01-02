---
name: speckit-spec-source
description: >-
  Read a GitHub Spec Kit (speckit) spec.md as the source of acceptance criteria: user
  stories and their acceptance scenarios, FR-001 / SC-001 ids, [NEEDS CLARIFICATION]
  markers, clarification sessions, draft and withdrawn items. Use when /test-specify or the
  planner imports criteria and practices.specSource names this skill.
metadata:
  author: ianoflynnautomation
---

# Spec Kit as the spec source

A Spec Kit feature lives in `specs/<NNN-feature-name>/` in the application repository
(the kit's `{appSpecs}`). Read the feature the user names, or the folder whose number
matches the current branch (`004-catalogue-browsing`). Read `spec.md` for criteria.

| File | Use |
| --- | --- |
| `plan.md`, `research.md`, `data-model.md`, `tasks.md` | Context for the build (a data rule). Never criteria |
| `contracts/` | The API contract: context for API scenarios and schemas |
| `quickstart.md` | End-to-end validation steps: context for journeys |
| `checklists/` | Checks on the quality of the requirements. Not criteria |
| `.specify/memory/constitution.md` | The project's principles (for example test-first). Context |

Spec Kit's templates change between releases. When the repository's files differ from this
skill, follow the files and say so in the report.

## Where the criteria are

`spec.md` follows the Spec Kit template:

| Section                                                                     | What it gives the test spec                                                                                                            |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `## User Scenarios & Testing` → `### User Story N - <title> (Priority: P1)` | The journey and its priority. P1 stories are the first candidates for acceptance coverage.                                             |
| `**Independent Test**:` under a story                                       | How the story can be tested on its own: a hint for the test slice and the first scenario. Not a criterion by itself.                   |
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

**`FR-001` exists in every feature.** Spec Kit numbers requirements per feature, so the id
is unambiguous inside one feature spec but not across them. Name the Spec Kit feature
(`004-catalogue-browsing`) on the feature spec's Requirements line. When coverage is
reported across features, cite `<NNN>:FR-001` instead, with a `requirementId` such as
`\d{3}:(?:FR|SC)-\d{3}`.

## Example

Source, `specs/004-catalogue-browsing/spec.md`:

```markdown
### User Story 1 - Browse products by category (Priority: P1)

**Acceptance Scenarios**:

1. **Given** the catalogue has footwear and outerwear, **When** the shopper filters by Footwear, **Then** only footwear is listed

- **FR-001**: System MUST let shoppers filter the catalogue by one category.
```

In the feature spec: a Coverage row `FR-001` with the note `US1 scenario 1`, owned by the
scenario that proves it, whose block says `Covers: FR-001`.

## Not yet a criterion

- `[NEEDS CLARIFICATION: …]` inside a requirement or scenario: the criterion is open. Copy
  the question to the feature spec's `## Open questions` with the source line, and give it
  no Coverage row until it is answered.
- `## Clarifications` → `### Session YYYY-MM-DD` with `- Q: … → A: …` lines records answers
  from `/speckit.clarify`. An answer there settles the matching question; cite the session.
- `**Status**: Draft` in the header: the spec isn't settled. Import it as usual, and say in
  the report that the source is a draft, so its criteria may still change.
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
- The report says which Spec Kit feature was read, and whether its status is Draft.
