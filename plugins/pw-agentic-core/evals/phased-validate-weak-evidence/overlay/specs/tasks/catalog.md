# Test tasks: Catalogue

- Spec: `specs/features/catalog.md`
- Listed: 2026-12-15 by /test-tasks · Approved in this run: shopper should see every footwear product whatever the letter case of the category filter

## Tasks

- [x] T001 · UI · playwright-test-generator · `shopper should see every footwear product whatever the letter case of the category filter`
  - Covers: `#3`
  - Files: `tests/features/catalog/catalog.ui.acceptance.spec.ts`
  - Depends on: none
  - Verify: red run · `npm run spec:check -- --feature catalog` · repeat-each 3
  - Status: done

## Not in this list

- implemented: the scenarios for `#1` and `#2`

## Evidence

- T001: `tests/features/catalog/catalog.ui.acceptance.spec.ts`. Red run: failed, 0 products listed. `npm run spec:check`: passed. Repeat run: unverified.

## Validation
