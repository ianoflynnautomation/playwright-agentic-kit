# Agentic workflows

Two [GitHub Agentic Workflows](https://github.com/github/gh-aw) (gh-aw) that run the kit's
agents in CI. Each is a complete workflow source: install it, edit the lines marked
`# TEAM:`, and compile.

| Workflow                                 | Trigger             | Effect                                                                           |
| ---------------------------------------- | ------------------- | -------------------------------------------------------------------------------- |
| [`spec-review.md`](spec-review.md)       | Pull request        | One comment: do the tests still match the feature specs and the suite's rules?   |
| [`playwright-fix.md`](playwright-fix.md) | `workflow_dispatch` | Reproduce failing tests on a local app; open a test-only PR or file an app issue |

## Install in a repository

```sh
gh aw add ianoflynnautomation/playwright-agentic-kit/workflows/spec-review.md@v1.0.1
gh aw add ianoflynnautomation/playwright-agentic-kit/workflows/playwright-fix.md@v1.0.1
# edit the `# TEAM:` lines in .github/workflows/*.md
gh aw compile spec-review playwright-fix
```

`playwright-fix` also needs two scripts in the repository:

- `.github/aw/start-app.sh <app dir>`: start the app, wait until it is healthy, seed it,
  and append only non-secret values to `$GITHUB_ENV`.
- `.github/aw/app-logs.sh <app dir>`: print the app's logs when the job fails.

Put the repository's own review rules (helpers, data constants, team conventions) in
`.github/aw/instructions.md`. Both workflows read it.

Set the `ANTHROPIC_API_KEY` secret (`engine: claude`). Issues on the app repository need a
`GH_AW_GITHUB_TOKEN` that may open issues there.

## Upgrade

`gh aw update` takes a newer kit release from the workflow's source and does a 3-way merge
that keeps the `# TEAM:` edits; then run `gh aw compile`. Never hand-edit the
`.lock.yml` files.
