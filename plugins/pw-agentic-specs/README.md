# pw-agentic-specs (optional)

A spec-source pack for [`pw-agentic-core`](../pw-agentic-core/README.md). Each skill tells
`/test-specify` and the planner how one spec-driven framework stores acceptance criteria:
where they are, what id to cite in `Covers:`, what is still open, and what is withdrawn.

| Skill                                                          | Reads                                                               |
| -------------------------------------------------------------- | ------------------------------------------------------------------- |
| [`speckit-spec-source`](skills/speckit-spec-source/SKILL.md)   | GitHub Spec Kit `specs/<NNN-feature>/spec.md`                       |
| [`openspec-spec-source`](skills/openspec-spec-source/SKILL.md) | OpenSpec `openspec/specs/` and change deltas in `openspec/changes/` |

The core plugin names no framework. With no skill named, `/test-specify` reads a product
spec by its own headings. A team on another format (a tracker export, a wiki page, a house
template) writes its own skill in the repository's skills folder and names that instead.

## Turn it on

1. Turn the plugin on next to the core plugin in `.claude/settings.json`, or copy one skill into the repository's
   skills folder to own it:

   ```json
   { "enabledPlugins": { "pw-agentic-specs@playwright-agentic-kit": true } }
   ```

2. Name the skill in `agentic.config.json`:

   ```json
   "practices": { "specSource": "speckit-spec-source" }
   ```

3. Set `specCheck.requirementId` to the ids the team cites, for example
   `"FR-\\d{3}|SC-\\d{3}"` for Spec Kit, or the tracker's pattern when a traceability file
   maps items to issues.

## Turn it off

Remove the plugin (or the copied skill) and set `practices.specSource` to `null`.
