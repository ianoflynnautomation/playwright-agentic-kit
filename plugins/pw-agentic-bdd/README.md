# pw-agentic-bdd (optional)

A scenario-style pack for [`pw-agentic-core`](../pw-agentic-core/README.md). It adds the
[`playwright-bdd`](skills/playwright-bdd/SKILL.md) skill: declarative, user-perspective
titles and Given/When/Then steps, example mapping from a requirement, and running `.feature`
files with the `playwright-bdd` package.

The core plugin prescribes no scenario style. Its planner, generator, API tester and
reviewer word scenarios as the skill named in `practices.scenarioStyle` says, or use the
policy's neutral wording when none is named. This plugin is one such skill. A team with
its own rules (arrange-act-assert, a house BDD style, or anything else) writes a skill in
its own skills folder and names that instead.

## Turn it on

1. Turn the plugin on next to the core plugin in `.claude/settings.json`:

   ```json
   { "enabledPlugins": { "pw-agentic-bdd@playwright-agentic-kit": true } }
   ```

   Or copy `skills/playwright-bdd/` into the repository's skills folder to own and edit it.

2. Name it in `agentic.config.json`:

   ```json
   "practices": { "scenarioStyle": "playwright-bdd" }
   ```

3. Keep `specCheck.stepAgreement` at `strict` if each planned step should be a
   `test.step` with the same wording.

## Turn it off

Remove the plugin (or the copied skill) and set `practices.scenarioStyle` to `null` or to
another skill.
