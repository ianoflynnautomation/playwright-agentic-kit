# Evals for pw-agentic-explore

One case, run on the core plugin's [reference shop](../../../evals/reference-shop/) like the
[core evals](../../pw-agentic-core/evals/README.md), whose layout and lessons apply. It loads the
core plugin too, because this plugin depends on it.

| Case                          | Checks                                                            |
| ----------------------------- | ----------------------------------------------------------------- |
| `explore-blocked-no-findings` | `/explore` with no browser reports blocked and confirms no defect |

```sh
npm run eval:explore -- --runs 1
```

Not run since the case moved here from the core plugin.

Not covered: the tester reproducing a defect. `npx playwright cli attach` needs a Unix socket, and
the eval sandbox denies those on Linux. Check it in a live session before a release that changes the
agent.
