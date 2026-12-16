# pw-agentic-squash (optional)

Squash TM integration for [`pw-agentic-core`](../pw-agentic-core/README.md). It adds one
skill, [`squash-tm`](skills/squash-tm/SKILL.md). The core agents never require it: they
consult it only when a repository lists it in `integrations`.

## Turn it on

1. Enable the plugin next to the core plugin:

   ```json
   {
     "enabledPlugins": {
       "pw-agentic-core@playwright-agentic-kit": true,
       "pw-agentic-squash@playwright-agentic-kit": true
     }
   }
   ```

2. List the skill in `agentic.config.json`: `"integrations": ["squash-tm"]`.
3. Add the client and its scripts to the repository:
   - the npm package `@playwright-squash/playwright-squash`;
   - `package.json` scripts `squash:sync`, `squash:run`, `squash:prune` (the skill shows
     how each is called);
   - a `@squash/annotations` re-export and a `squash-config.json` with the folder layout;
   - the `SQUASH_TM_*` variables in CI.
4. Describe the team's Squash project, folder layout and any local instance in its
   environments skill.

## Turn it off

Remove `"squash-tm"` from `integrations` and disable the plugin. Tests keep their
`@squash` tags and pins; nothing runs or syncs without the client and its scripts.
