---
name: trace-correlation
description: Join a Playwright test attempt to what the application's backend did while it ran (optional integration). Every attempt has a deterministic trace id (run id + test id + retry) sent as traceparent on all its browser and API requests. npm run trace:correlate reads test-results/results.json and pulls that trace from Tempo or the API container's log lines in the attempt's time window (Docker). Use when /triage classifies a failed run and this skill is listed in integrations, when healing or de-flaking a test, or when separating an app bug from a test bug. Do not use for front-end timing (devtools skill).
---

# Trace correlation

A UI failure says what the visitor saw. The backend says why. Each test attempt is the
root of its own distributed trace, created by the suite's trace fixture (the plugin
README gives its contract). The fixtures
send `traceparent` with that id on every browser and API request, and the attempt's
`trace-id` annotation records it in `test-results/results.json`, with or without OTel.

## Run it

```sh
npm run trace:correlate                                   # every failed attempt of the last run
npm run trace:correlate -- --test '<title regex>' --all   # chosen attempts, passing ones too
npm run trace:correlate -- --tempo http://127.0.0.1:3200  # add Tempo
npm run trace:correlate -- --json                         # machine-readable
```

Per attempt it prints the title, project, retry, status, error and trace id, and then:

- **Tempo** (exact): span count per service, failing spans (error status, HTTP ≥ 400,
  exception events, Mongo query) and the five slowest spans.
- **Docker** (approximate): API log lines inside the attempt's window (±250 ms) with
  WARN/ERROR, 4xx/5xx and slow (> 500 ms) responses, plus how many other attempts share
  that window.

## When `/triage` loads this skill

`/triage` reads every skill in `integrations` before it assigns a failure class. This
skill is the one that joins an attempt to backend activity. Run it for the failed
attempts, then hand the evidence back. Do not edit a test, and do not classify on your
own.

```sh
npm run trace:correlate -- --json
npm run trace:correlate -- --json --report <report> --test '<title>'
```

Use `--report` when triage was given a report path. Use `--test` when it was given one
title. Apply the reading table below. Return the trace id, the decisive span or log
line, and which row matched.

- A 5xx, exception, or Mongo timeout is an application or environment finding. Triage
  must not send that failure for repair.
- A 429 is environment.
- When neither backend is reachable, say so. Triage may classify from the report and
  the spec, and it must say the backend was not checked.
- Log lines matched only by time are not proof while the run used more than one worker.

## Which backend you have

| Target                    | What works                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------- |
| Docker (`APP_ENV=docker`) | Log window only. The API runs with `OTEL_SDK_DISABLED`, and its `TraceId` is local |
| Cluster with Tempo        | Tempo by id. Run the test with OTel on and pass `--tempo` (setup: team overlay)    |
| Neither reachable         | The trace id and timings only; say that the backend could not be checked           |

Your environment's Tempo and collector setup (port-forwards, the OTel endpoint) belongs
in the repository's environments skill. The general shape:

```sh
OTEL_EXPORTER_OTLP_ENDPOINT=<collector> PLAYWRIGHT_HTML_OPEN=never \
  npx playwright test -c {uiConfig} <spec>:<line>
npm run trace:correlate -- --tempo <tempo query URL>
```

## Make the window clean

The Docker window catches every request in that interval. With parallel workers
(`shared with N other attempts`), lines may belong to another test. Reproduce the
failing test alone first (`<spec>:<line>`, `--workers=1`; the investigator does this anyway),
then correlate that run. Tempo has no such problem.

## Reading the result

| Backend shows                                        | Means                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------- |
| 5xx, exception, Mongo timeout in the window or trace | App or environment defect. Report it; do not touch the test   |
| 429 on a startup or list API                         | Rate limit (`{environmentsSkill}`). Environment, not code     |
| Slow spans close to the test's timeout               | Environment or perf. Use the devtools skill for the front end |
| 200s with correct timing, test still failed          | The front end or the test. Back to the trace and DOM          |
| No requests at all for the route                     | The page never fetched (boot or flag problem, wrong route)    |
| Passing and failing attempts differ only server-side | Flake caused by the backend; compare their two traces         |

Cite the trace id and the decisive line or span in the report. A heal that ignores a
backend 5xx is not a heal.
