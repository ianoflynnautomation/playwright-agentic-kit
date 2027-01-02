# Evals for pw-agentic-specs

Two cases, run on the core plugin's [reference shop](../../../evals/reference-shop/) like
the [core evals](../../pw-agentic-core/evals/README.md), whose layout and lessons apply.
Each case's `shop.json` sets `practices.specSource` to its skill. The Spec Kit overlay adds
a spec with an open clarification, a withdrawn story and a metric; the OpenSpec overlay adds
a current spec and a change that modifies, removes and renames requirements.

| Case                         | Checks                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| `specsource-trigger-speckit` | Loads `speckit-spec-source`; maps criteria to FR ids; holds the open question; skips withdrawn and metric |
| `specsource-trigger-openspec` | Loads `openspec-spec-source`; flags only the changed scenario's test; skips the removed requirement; keeps coverage through a rename |

```sh
npm run eval:specs -- --runs 1
```

Run once in December 2026: 1.0 with the plugin and 1.0 without. The skill fired, but a
clearly labelled Spec Kit spec is easy for the base model too, so the case shows no score
difference yet. A spec whose ids live in a separate traceability file would test the
skill's id rule harder.
