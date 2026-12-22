# Feature Specification: Catalogue pricing

## User Scenarios & Testing

### User Story 1 - See what a discounted product used to cost (Priority: P2)

A shopper looking at a discounted product sees both prices, so the saving is clear.

**Acceptance Scenarios** (one requirement issue each):

1. **`#4`**: **Given** a product is discounted, **When** a shopper opens the catalogue,
   **Then** the product shows its list price struck through next to the sale price.
2. **`#5`**: _Withdrawn 2026-12-10._ Showing the saving as a percentage badge. Merchandising
   dropped it.

## Requirements

- **FR-004**: A discounted product MUST show its list price, struck through, beside the sale
  price (`#4`).
