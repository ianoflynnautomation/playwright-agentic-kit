# Evals for pw-agentic-bdd

One case, run on the core plugin's [reference shop](../../../evals/reference-shop/) like
the [core evals](../../pw-agentic-core/evals/README.md), whose layout and lessons apply.
The case's `shop.json` sets `practices.scenarioStyle` to `playwright-bdd`.

| Case                | Checks                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `skill-trigger-bdd` | A request to word a title and steps loads `playwright-bdd`; the reply is actor-should-outcome with Given/When/Then |

```sh
npm run eval:bdd -- --runs 1
```

The case moved here from the core evals in 1.3.0, when the skill left the core plugin.
