---
name: openspec-spec-source
description: >-
  Read OpenSpec specs (openspec/specs) and change deltas (openspec/changes) as the source
  of acceptance criteria: Requirement and Scenario blocks, ADDED / MODIFIED / REMOVED /
  RENAMED requirements, citing requirements by name, and which tests a delta affects. Use
  when /test-specify or the planner imports criteria and practices.specSource names this
  skill.
metadata:
  author: ianoflynnautomation
---

# OpenSpec as the spec source

OpenSpec keeps the current behaviour in `openspec/specs/<capability>/spec.md`
(capabilities may nest, such as `identity/user-auth`) and proposed changes in
`openspec/changes/<change-id>/`. Format details have changed between OpenSpec releases;
when the repository's files differ from this skill, follow the files and say so in the
report.

## Which files are the source

- **Current behaviour:** `openspec/specs/**/spec.md`. This is what a regression suite
  protects.
- **A change being built:** `openspec/changes/<change-id>/specs/**/spec.md`, holding deltas.
  Import from a change only when the user names it. Its `proposal.md` says why, `design.md`
  (when present) the technical decisions and `tasks.md` the work; none is a criterion.
- **Archived changes:** `openspec/changes/archive/YYYY-MM-DD-<change-id>/`. History: their
  deltas are already merged into `openspec/specs/`. Read them only to explain a change.

- **Project context:** `openspec/project.md` (or the newer equivalent the repository has) is
  vocabulary and conventions, not criteria.

When the OpenSpec CLI is installed, `openspec list` and `openspec show <item>` give the
parsed view of specs and changes, and `openspec validate <item>` says whether a file follows
the format. A spec that fails validation explains a block that looks wrong. Flags change
between releases: check `openspec --help`.

## Where the criteria are

```markdown
### Requirement: Session expiry

The system SHALL end a session after 30 minutes without activity.

#### Scenario: Idle session

- **WHEN** a signed-in user is inactive for 30 minutes
- **THEN** the next request asks them to sign in again
```

- `### Requirement: <name>` with SHALL or MUST is a criterion. SHOULD and MAY are
  preferences: import them only when a scenario makes them observable.
- `#### Scenario: <name>` under it is one observable behaviour. Steps are bullets starting
  `GIVEN`, `WHEN`, `THEN` or `AND`, with or without bold. OpenSpec requires exactly four
  `#`: a scenario under another heading level is not parsed as one. Import it only if its
  meaning is clear, and say in the report that its heading is malformed.
- A requirement with no scenario is still a criterion; the planner proposes its scenario.

## Deltas in a change

| Section                      | Meaning for the test spec                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| `## ADDED Requirements`      | New criteria once the change is approved.                                                                |
| `## MODIFIED Requirements`   | The requirement's full new text replaces the old. Compare its scenarios with the current ones: flag the tests of scenarios that changed or disappeared, add new scenarios as criteria, leave unchanged ones alone. |
| `## REMOVED Requirements`    | Withdrawn. Skip it, list it in the report, and flag any test that cites it.                              |
| `## RENAMED Requirements`    | `FROM: ### Requirement: <old>` and `TO: ### Requirement: <new>`: the same requirement. Update the citation, not the coverage, and keep the old name in the Coverage row's note. |

**A change that isn't built yet** describes behaviour that doesn't exist. Plan its
scenarios, but don't expect their tests to pass until the change is implemented. In the
agentic kit, a test written ahead of the behaviour is held, not reported as a defect. After
the change is archived, its deltas are in `openspec/specs/`: cite from there.

## Ids for `Covers:`

OpenSpec requirements have names, not ids.

1. When the change or the repository links requirements to tracker issues (in
   `proposal.md`, a traceability file, or the requirement text), cite the tracker id.
2. Otherwise cite `<capability>:<requirement-name-in-kebab-case>`, for example
   `auth:session-expiry`, and set `specCheck.requirementId` to match, for example
   `[a-z0-9-]+(?:/[a-z0-9-]+)*:[a-z0-9-]+`.
3. A rename changes the citation. Record the old name in the Coverage row's note so the
   history stays traceable.

## Example

Source, `openspec/specs/auth/spec.md`:

```markdown
### Requirement: Session expiry

The system SHALL end a session after 30 minutes without activity.

#### Scenario: Idle session

- **WHEN** a signed-in user is inactive for 30 minutes
- **THEN** the next request asks them to sign in again
```

In the feature spec: a Coverage row `auth:session-expiry` owned by the scenario that proves
it, and that scenario's block with `Covers: auth:session-expiry`. If the change
`shorten-sessions` MODIFIES it to 15 minutes, the test of "Idle session" is flagged for
review, and the Coverage row's note says `modified by shorten-sessions`.

## Not yet a criterion

- An ADDED requirement in a change the user has not named or approved.
- A requirement or scenario with an open question in its text, or one `proposal.md` lists
  as undecided: copy it to the feature spec's `## Open questions`.
- A REMOVED requirement, or a capability retired by the change.

## Checks before you finish

- Every Coverage row cites a requirement that exists in `openspec/specs/` or in the change
  the user named.
- MODIFIED requirements flag only the tests of scenarios that changed, not silently
  re-imported and not every test of the requirement.
- Renamed requirements keep their coverage, with the new citation and the old name noted.
- Removed and unapproved requirements are listed in the report, not imported.
