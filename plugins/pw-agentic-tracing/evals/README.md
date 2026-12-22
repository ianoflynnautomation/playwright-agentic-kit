# Evals for pw-agentic-tracing

One case, run on the core plugin's [reference shop](../../../evals/reference-shop/) like
the [core evals](../../pw-agentic-core/evals/README.md), whose layout and lessons apply.

| Case              | Checks                                                                                |
| ----------------- | ------------------------------------------------------------------------------------- |
| `tracing-trigger` | A backend question about a failed attempt loads `trace-correlation`; nothing invented |

No backend is reachable in an eval run, so the reply must say the backend was not
checked and give the way to check it (`npm run trace:correlate`, Tempo by trace id, or
the API logs in the attempt's window).

```sh
npm run eval:tracing -- --runs 1
```

Run once in December 2026: 1.0 with the plugin and 1.0 without, so the case shows the
skill firing but no score difference yet.
