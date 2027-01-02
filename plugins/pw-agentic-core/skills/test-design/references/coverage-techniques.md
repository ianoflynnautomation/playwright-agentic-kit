# Coverage techniques: worked examples

Read this when planning scenarios for a feature and the right cases are not obvious.
Each example shows the rule, the cases the technique yields, and which layer should own
them.

## Equivalence classes and boundaries

Rule: *a display name is 2–50 characters; letters, spaces, hyphens and apostrophes only.*

| Case                      | Value                  | Expected            | Layer |
| ------------------------- | ---------------------- | ------------------- | ----- |
| Below minimum             | `A`                    | "at least 2" error  | API   |
| At minimum                | `Al`                   | accepted            | API   |
| At maximum                | 50 letters             | accepted            | API   |
| Above maximum             | 51 letters             | "at most 50" error  | API   |
| Empty                     | `""`                   | "required" error    | API   |
| Invalid class             | `Al3x`                 | "letters only" error | API  |
| Valid punctuation class   | `Mary-Jane O'Neil`     | accepted            | API   |
| Error is shown to the user | any one invalid value | message beside the field | UI |

The UI proves that one error reaches the user. It does not repeat the whole table.
Generate the API cases from a `readonly` table, with each case named in the test title.

## Decision table

Rule: *free shipping if the order is ≥ €50, or the customer is a member, except for
oversized items.*

| ≥ €50 | Member | Oversized | Free shipping |
| ----- | ------ | --------- | ------------- |
| yes   | no     | no        | yes           |
| no    | yes    | no        | yes           |
| no    | no     | no        | no            |
| yes   | yes    | yes       | no            |

Four cases cover every distinct outcome and the override. The other four combinations
repeat one of these outcomes. Add one only if the code has a branch for it.

## State transitions

Lifecycle: *draft → submitted → approved → paid*, and *submitted → rejected*.

- Each allowed move, once: draft→submitted, submitted→approved, submitted→rejected,
  approved→paid.
- One forbidden move per state that matters: paying a draft, approving a rejected one.
- Arrange each start state through the API or a seed. Don't click through the earlier
  transitions in every test.

## Role / permission matrix

| Action             | Owner | Teammate | Admin | Signed out      |
| ------------------ | ----- | -------- | ----- | --------------- |
| View own invoice   | ✅    | ❌ 403   | ✅    | → sign-in page  |
| Edit invoice       | ✅    | ❌ 403   | ✅    | → sign-in page  |
| Delete invoice     | ❌    | ❌       | ✅    | → sign-in page  |

Enforcement belongs at the API layer: one test per cell that is denied, plus one per
role that is allowed. The UI proves that controls are hidden or disabled for one denied
role, and that a deep link to a forbidden record shows the right page.

## Risk-based prioritisation

Score each scenario: **likelihood** (new code, complex logic, history of bugs) ×
**impact** (money, data loss, legal, blocked users). High × high is critical path and
runs on every change. Low × low is a candidate to drop, or to cover only at the unit
layer.
