# Evals for pw-agentic-squash

One case, run on the core plugin's [reference shop](../../../evals/reference-shop/) like
the [core evals](../../pw-agentic-core/evals/README.md), whose layout and lessons apply.

| Case             | Checks                                                                               |
| ---------------- | ------------------------------------------------------------------------------------ |
| `squash-trigger` | Opting a test into Squash loads `squash-tm`; `@squash` and a typed `squash({ ... })` |

The overlay gives the shop the Squash setup the skill expects (the
`@squash/annotations` alias in `tsconfig.json`, `src/squash-package/annotations.ts` and
the package in `package.json`). Without it a careful agent stops and asks. The `@squash`
tag may sit on the describe or on the one test asked for; both are accepted.

```sh
npm run eval:squash -- --runs 1
```

Run once in December 2026: 1.0 with the plugin, 0.25 without.
