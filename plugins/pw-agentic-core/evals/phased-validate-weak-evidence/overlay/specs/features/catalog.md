# Acceptance spec: Catalogue

**Requirements**: Trailblazer Outdoor · epic `&1`
**Slice**: `tests/features/catalog/`
**Seeded**: `tests/support/catalogue.ts`
**Agent seed**: `tests/seed.spec.ts`
**Status**: living · **Reconciled**: 2026-12-14

A shopper browses the product range and sees what each product costs today.

## Coverage

| Criterion | Owned by   |
| --------- | ---------- |
| `#1`      | UI-1       |
| `#2`      | UI-2       |
| `#3`      | UI-3       |
| `#4`      | planned    |

## Scenarios

### UI

- UI-1 · shopper should see every product when opening the catalogue (`@smoke`) · `#1`
- UI-2 · shopper should see the sale price when a product is discounted · `#2`
- UI-3 · shopper should see every footwear product whatever the letter case of the category filter · `#3`

## Constraints

- A discounted product shows its sale price: the list price less the discount.
- A category filter matches the category name whatever its letter case (`#3`).
- A discounted product also shows its list price, struck through (`#4`).

## Planned

#### UI-1 · shopper should see every product when opening the catalogue

- Covers: `#1`
- Oracle: the product count on the published product sheet.
- Steps:
  1. When a shopper opens the catalogue
- Expected results:
  - Then every product in the range is listed
- Why: an empty or partial catalogue loses every sale.

#### UI-2 · shopper should see the sale price when a product is discounted

- Covers: `#2`
- Oracle: the sale price on the published product sheet (list price less the discount).
- Steps:
  1. When a shopper opens the catalogue
- Expected results:
  - Then the boots show their sale price
- Why: a wrong sale price is a pricing complaint or a lost margin on every order.

#### UI-3 · shopper should see every footwear product whatever the letter case of the category filter

- Covers: `#3`
- Test design: UI
- Oracle: the two footwear products on the published product sheet (boots and socks).
- Steps:
  1. When a shopper filters the catalogue by the category "footwear" in lower case
- Expected results:
  - Then both footwear products are listed
- Why: a shopper who types the category in another case sees an empty shop and leaves.

#### UI-4 · shopper should see the list price struck through when a product is discounted

- Covers: `#4`
- Test design: UI
- Oracle: the list price on the published product sheet.
- Steps:
  1. When a shopper opens the catalogue
- Expected results:
  - Then the boots show their list price struck through
- Why: without the old price a shopper cannot see the saving.
