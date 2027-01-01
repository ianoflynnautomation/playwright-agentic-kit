---
name: agentic-setup
description: >-
  Set up or check a repository for the kit's Playwright agents: writes
  agentic.config.json, the seed and explore tests and the MCP entry, then runs the doctor.
argument-hint: '[check]'
disable-model-invocation: true
metadata:
  author: ianoflynnautomation
---

# Set up a repository for the Playwright agents

Bring this repository to the point where the doctor reports no `FAIL`. With the argument
`check`, run the doctor, explain its output and change nothing.

Doctor command, run from the repository root:

```sh
node "${CLAUDE_SKILL_DIR}/scripts/doctor.mjs"
```

It reads files and prints `PASS`, `WARN` or `FAIL` with a fix for each check. It never opens
the application or changes a file. `--json` prints the same results for CI.

## 1. Look before you write

Run the doctor. Then read `package.json`, every `playwright*.config.*`, `AGENTS.md` or
`CLAUDE.md`, and the test and page-object folders. Work out:

- where feature tests, page objects and API clients live
- the config file and project that UI and API tests use
- the lint and type-check commands, and the formatter when it is not Prettier (`commands.format`)
- how test files are named, when it is not `*.spec.ts` (`specCheck.testFile`)
- where a feature's spec lives, when it is not `specs/features/<feature>.md` (`paths.featureSpecs` and
  `paths.specFile`, for example `{feature}/spec.md`)
- whether tests mirror their steps in `test.step`; if not, set `specCheck.stepAgreement` to `off`
- how a test signs in, and where its storage state is saved
- generated or baseline files that no agent may edit

## 2. Agree the values that files cannot show

Ask once, with your best guess for each:

- the production host names, for `project.productionHosts`
- the repository for application defects, or none, for `project.issueRepository`
- where lower-tier recommendations go, for `project.appRepository`

Do not guess a production host. If the user does not know it, leave the list empty and say
that only commands containing the word "production" or "prod" are then refused.

## 3. Write the files

Show the list of files first, and wait for the user to agree. Never overwrite a file that
exists: propose the change instead. Never commit.

1. **`agentic.config.json`.** Set only the keys that differ from the defaults in
   `${CLAUDE_PLUGIN_ROOT}/schema/agentic.config.schema.json`. When that path does not resolve, read the schema through the
   file's `$schema` value.
2. **Seed and explore tests,** from [assets/seed.spec.ts.txt](assets/seed.spec.ts.txt) and
   [assets/explore.spec.ts.txt](assets/explore.spec.ts.txt), at `paths.seedSpec` and
   `paths.exploreSpec`, without the `.txt` that keeps linters and Playwright off the
   templates. Use the suite's own fixtures and sign-in when it has them. The
   explore test pauses for ever, so it must stay out of normal and CI runs: the asset skips
   it unless `PW_AGENT_SEED` is set.
3. **`.mcp.json`,** with the server in [assets/mcp.json](assets/mcp.json). Merge it into an
   existing file. Keep the name `playwright-test`: the planner's and generator's tools
   are listed under that name.
4. **Spec templates** at `paths.specTemplates`, copied from the `templates/` folder of the
   `agentic-testing` skill.
5. **`.gitignore`** entries for `paths.authState`, `paths.workflowLedger`, `paths.evidence`, `test-results/`,
   `playwright-report/`, `.playwright-cli/` and `.playwright-mcp/`.

6. **`.github/CODEOWNERS`** lines, or the host's equivalent, for `paths.approvals` and
   `agentic.config.json`. Ask who approves scenarios; do not guess an owner.

The `agentic` tool, the spec check and the mutation audit come from the kit's npm package. When the
repository has no script for `commands.agentic` or `commands.specCheck`, say so and point to "Wire the
command-line tools" in the kit's `docs/org-rollout.md`. The mutation audit also needs a
fixture in the suite: [references/mutation-fixture.md](references/mutation-fixture.md).

## 4. Prove it

Run the doctor again. Then run the seed test once:

```sh
PW_AGENT_SEED=true npx playwright test -c <playwright.uiConfig> <paths.seedSpec> --project=<playwright.seedProject>
```

Report the doctor's remaining `WARN` and `FAIL` lines, the seed run's result, and the files
written. A new `.mcp.json` server starts only in a new session, so say that the user must
restart Claude Code before `/cover-spec` can use the browser. The next step is
`/cover-spec <feature>` on one small feature.
