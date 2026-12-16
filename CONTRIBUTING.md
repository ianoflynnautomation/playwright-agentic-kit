# Contributing

Thanks for helping improve the kit. Open an issue to discuss a larger change before you
start; small fixes can go straight to a pull request.

## Development

Node.js 22 or later and Claude Code are the only requirements. There are no npm
dependencies to install.

The agents in `plugins/pw-agentic-core/agents/` are the single source. After changing an
agent, the policy or the hand-off contract, regenerate the adapters and the
`agentic-testing` skill body:

```sh
npm run build
```

## Checks

Every pull request must pass these. CI runs the first line.

```sh
npm run check                    # generated files, project-neutral wording, links, hook tests
claude plugin validate .         # marketplace manifest
claude plugin validate plugins/pw-agentic-core
```

`npm run check` includes `scripts/check-terms.mjs`, which keeps any one team's product,
data or environment names out of the kit. Repository-specific values belong in the
consuming repository's `agentic.config.json` and its own skills.

## Evals

Changes to an agent, a hook or the policy are scored with
[`claude plugin eval`](plugins/pw-agentic-core/evals/README.md) against a small reference
app with planted defects. Each case runs with and without the plugin.

```sh
npm run eval:one -- healer-app-defect   # one case, one run, while you iterate
npm run eval                            # every case, 3 runs each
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

A release is a `vX.Y.Z` git tag on `main`.

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
