# Move a suite from 2.x to 3.0

3.0 changes the spec format. Scenarios have ids, and approvals are records instead of a
`Status: approved` line. All ten commands keep their names and steps.

1. Update the plugin and the tools package to 3.0.0. Add an `agentic` script when there is none,
   and remove `"agentic": null` from `commands` in `agentic.config.json`.
2. Look at what the converter will do, then run it:

   ```sh
   npm run agentic -- migrate
   npm run agentic -- migrate --write
   ```

   Numbered titles become `- UI-14 · title`: the prefix is the `###` heading above the list, and the
   number stays. A block takes the id of its listed title, or the next free number.
   `Status: approved` lines go.

3. Review the files in `paths.approvals`. Scenarios that were approved **or already had a test** get a
   record marked `"migrated": true`: it protects them from now on, but nobody reviewed them one by
   one. `agentic approve` replaces the mark when you do.
4. Run `spec:check`. It names anything the converter left.
5. Update your copy of the spec templates, and your own docs and skills that mention numbered titles
   or `Status: approved`.
6. Give `paths.approvals` code owners, and add `--strict` to the CI step. See
   [the integrity gate](integrity-gate.md#approvals).

The pull request that migrates reports one `approval-added` finding for each feature and no `weaker` one.
Open branches that add scenarios need `migrate` again after they merge the base. Two branches can take
the same id; `spec:check` reports that.
