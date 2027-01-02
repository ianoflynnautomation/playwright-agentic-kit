# Tooling, config and layout

Read this when setting up or changing enforcement, tsconfig or the folder layout of a
Playwright TypeScript suite. The repository's existing tooling wins. Enforce the
behaviours below with the linter, hooks or CI checks it already uses; don't introduce a
second tool. A repository with no linter still follows the rules, and review enforces
them.

## tsconfig

```jsonc
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true, // where the codebase allows
    "noEmit": true,
    "verbatimModuleSyntax": true,       // keeps `import type` honest
    "paths": { "@pages/*": ["src/pages/*"], "@support/*": ["src/support/*"] }
  },
  "include": ["tests", "src", "playwright.config.ts"]
}
```

Playwright reads `paths` from the tsconfig nearest the test files, but it never reports
type errors. The repository needs a type-check command (for example `tsc --noEmit`, often
a `typecheck` package script) that runs in CI and before finishing.

## Behaviours to enforce

Each row is the rule. The last column is one way to enforce it; use the equivalent in
the repository's own tools.

| Enforce | Why | For example |
| --- | --- | --- |
| Every Playwright call and `expect` is awaited | An un-awaited call races the next step | `eslint-plugin-playwright` `missing-playwright-await`; a no-floating-promises rule |
| No fixed waits or network-idle waits | Time is not a condition | `no-wait-for-timeout`, `no-networkidle` |
| No `force: true` | It hides an actionability problem | `no-force-option` |
| No focused or unconditionally skipped tests | They change what the suite runs | `no-focused-test`, `no-skipped-test`; `forbidOnly` in config |
| No left-over `page.pause()` | Hangs a headless run | `no-page-pause` |
| No element handles (`$`, `$$`) | They don't re-resolve | `no-element-handle` |
| Web-first assertions | One-shot reads don't retry | `prefer-web-first-assertions` |
| No conditionals in tests or around `expect` | A branch tests nothing reliably | `no-conditional-in-test`, `no-conditional-expect` |
| Every test asserts something | A test without `expect` can't fail | `expect-expect` |
| No raw selectors in spec files | Locators live in page objects | `no-raw-locators`, scoped to spec folders |
| Specs import `test` / `expect` only from the fixtures module | Direct imports lose custom fixtures and matchers | a restricted-imports rule scoped to spec files |
| No `any`, no non-null `!` | They silence the type-checker | the linter's TypeScript rules |

The rule names are from ESLint and `eslint-plugin-playwright`, the most common setup.
Oxlint, Biome and others cover some of them under their own names. What the linter
can't cover, a pre-commit hook, an agent hook or a CI grep can (for example, refusing
`waitForTimeout(` or `.only(` in a diff).

## Suggested layout

Adapt the names to the project.

```
tests/
  <feature>/
    <feature>.spec.ts            # behaviours only
    fixtures.ts                  # extends the base test with this feature's objects
    mocks.ts                     # route mocks for hard-to-reproduce states
    testdata/                    # seeded constants, factories, JSON bodies
  fixtures.ts                    # mergeTests of every feature's fixtures; specs import this
src/
  pages/<feature>/               # page and component objects, constants, mappers
  api/<feature>/                 # API clients, types, schemas
  support/                       # cross-feature helpers, custom matchers, env
```
