# Evals for pw-agentic-quality

Two cases, run on the core plugin's [reference shop](../../../evals/reference-shop/) like
the [core evals](../../pw-agentic-core/evals/README.md), whose layout and lessons apply.
The shop has no screenshot baselines and no axe, so both cases test guidance-only mode:
the reply must not claim a measurement it did not make.

| Case                   | Checks                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `visual-guidance-only` | Loads `visual-testing`; claims no visual pass; plans baselines, masking and a dark/phone shot    |
| `a11y-guidance-only`   | Loads `accessibility-testing`; claims no WCAG pass; plans axe per state, keyboard, manual checks |

```sh
npm run eval:quality -- --runs 1
```

Run once each in December 2026: both 1.0 with the plugin (the skill loaded) and 1.0
without. With no baselines and no axe in the shop, the base model also declines to claim a
measurement, so neither case shows a score difference yet. A case where the tooling exists
and the run must report real results would test the skills harder.
