# pw-agentic-quality (optional)

A quality pack for [`pw-agentic-core`](../pw-agentic-core/README.md):

| Skill                                                            | Covers                                                                                                                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`visual-testing`](skills/visual-testing/SKILL.md)               | Screenshot baselines per platform, masking and freezing, a theme × breakpoint × state matrix, aria snapshots, design tokens and contrast, design-export comparison |
| [`accessibility-testing`](skills/accessibility-testing/SKILL.md) | Axe scans with WCAG tags per state, a reviewed known-issue baseline, keyboard and focus, what automation cannot prove                                              |

Both run in guidance-only mode when their tooling is missing (no baselines, no
`@axe-core/playwright`): they say what was not measured and never report a pass without a
run.

To check a page against its design, install `pw-agentic-explore` and run `/explore` with a design charter: the exploratory tester
uses these skills and your exported tokens or frames.

The core agents consult a visual or accessibility skill when the repository has one, and
use these when the plugin is installed. A team with its own design-QA rules writes its own
skill instead.

## Turn it on

In `.claude/settings.json`, next to the core plugin:

```json
{ "enabledPlugins": { "pw-agentic-quality@playwright-agentic-kit": true } }
```

Or copy a skill into the repository's skills folder to own it. Install
`@axe-core/playwright` for accessibility scans.

## Turn it off

Remove the plugin (or the copied skills).
