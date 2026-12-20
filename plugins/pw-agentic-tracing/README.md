# pw-agentic-tracing (optional)

Tracing integration for [`pw-agentic-core`](../pw-agentic-core/README.md). It adds the
[`trace-correlation`](skills/trace-correlation/SKILL.md) skill and its script,
[`trace-correlate.mjs`](skills/trace-correlation/scripts/trace-correlate.mjs). `/triage`
runs it before classifying a failed run. The healer and the flake hunter consult it to
tell an app or environment fault from a test fault. None of them require it, and a
backend 5xx is not healed.

## Turn it on

1. Install the plugin next to the core plugin:

   ```sh
   claude plugin install pw-agentic-tracing@playwright-agentic-kit --scope project
   ```

2. List the skill in `agentic.config.json`: `"integrations": ["trace-correlation"]`.
3. Add the script as `npm run trace:correlate` (copy it, or point at the plugin's copy).
4. Provide the trace fixture. The script relies on this contract:
   - every test attempt gets a deterministic trace id (for example from the run id, test
     id and retry) recorded as a `trace-id` annotation in the JSON report
     (`test-results/results.json`);
   - the fixtures send that id as `traceparent` on every browser and API request;
   - the app exports OpenTelemetry to a Tempo the script can query (`--tempo` or
     `TEMPO_URL`), or runs as a Docker container whose logs it can read (`--container`).
5. Describe the team's collector, Tempo and port-forwards in its environments skill.

## Turn it off

Remove `"trace-correlation"` from `integrations` and disable the plugin. The agents then
report that the backend was not checked.
