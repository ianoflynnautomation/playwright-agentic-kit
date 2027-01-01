# Contributing

Thanks for helping improve the kit. Open an issue to discuss a larger change before you
start; small fixes can go straight to a pull request.

## Development

Node.js 22 or later and Claude Code are the only requirements. There are no npm
dependencies to install.

The agents in each plugin's `agents/` folder are the single source. After changing an
agent, the policy or the hand-off contract, regenerate the adapters and the
`agentic-testing` skill body:

```sh
npm run build
```

## Checks

Every pull request must pass these. CI runs the first line.

```sh
npm run check                    # generated files, project-neutral wording, links, agent files, tests
claude plugin validate .         # marketplace manifest
claude plugin validate plugins/pw-agentic-core
```

`npm run check` includes `scripts/check-terms.mjs`, which keeps any one team's product,
data or environment names out of the kit. Repository-specific values belong in the
consuming repository's `agentic.config.json` and its own skills.

`scripts/check-agents.mjs` reads every agent, skill and command. It fails on a file that ends
mid-sentence, an undefined placeholder, an unknown skill name, a description with no "Use
when", an agent missing from a hook or a list, and versions that differ.

### Writing an agent, a skill or a command

- Start the description with what it does, then "Use when". Claude chooses by that text alone,
  and every session pays for it.
- Preload `agentic-testing` in each agent, and do not repeat the policy in the body.
  Preload a second skill only when every run of that agent follows it, as the API tester does with
  `playwright-api-testing`. A preloaded skill is in the context from the start of every run, so a skill
  for some runs is named in the body and loaded when it is needed. A name that is not installed is
  skipped without an error, so the body still says which skill to follow.
- A command that waits for the user's answer runs in the main conversation. Do not give it
  `context: fork`: the fork ends, and the answer reaches a conversation that never saw the rules.
- Keep `SKILL.md` under 500 lines. Give each rule one owner, and link to it from other skills.
- Add an agent only for a job with its own tools, write scope or fresh context. Otherwise add a
  skill or a charter.

## Evals

Changes to an agent, a hook or the policy are scored with
[`claude plugin eval`](plugins/pw-agentic-core/evals/README.md) against a small reference
app with planted defects. Each case runs with and without the plugin.

```sh
npm run eval:one -- investigator-app-defect   # one case, one run, while you iterate
npm run eval                            # every case, 3 runs each
npm run eval:browser                    # the cases that need a real browser, one run each
```

Evals start real Claude Code sessions on your own credentials and cost money, so they
are not run in CI. A release requires every case to score 1.0 with the plugin.

## Versioning and releases

The kit follows [Semantic Versioning](https://semver.org). Keep the same version in
`.claude-plugin/marketplace.json`, the plugin's `plugin.json` and
`packages/agentic-tools/package.json`, and record the change in
[CHANGELOG.md](CHANGELOG.md).

- **Major:** a breaking change to the `agentic.config.json` schema, an agent's name, the
  hand-off contract or the policy's rules.
- **Minor:** a new agent, skill, hook, command or config key with a default.
- **Patch:** wording changes and fixes.

A release is a `vX.Y.Z` git tag on `main`, and a `pw-agentic-core--vX.Y.Z` tag on the same commit:
Claude Code reads that form to resolve the version range in `pw-agentic-explore`'s `dependencies`.

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
