# Feature Specification: Catalogue browsing

**Feature Branch**: `004-catalogue-browsing`
**Status**: Draft

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse products by category (Priority: P1)

A shopper narrows the catalogue to one category to find what they need.

**Acceptance Scenarios**:

1. **Given** the catalogue has footwear and outerwear, **When** the shopper filters by Footwear, **Then** only footwear is listed
2. **Given** a product is sold out in every size, **When** the shopper views the catalogue, **Then** its card says "Out of stock"

### User Story 2 - Sort by price (Priority: P3)

Withdrawn 2026-12-01: sorting moves to a later release.

### Edge Cases

- What happens when a category has no products? The catalogue shows "No products in this category".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST let shoppers filter the catalogue by one category.
- **FR-002**: System MUST mark a product sold out in every size as out of stock.
- **FR-003**: System MUST show a sale price for discounted products for [NEEDS CLARIFICATION: which customer groups see sale prices?]
- **FR-004**: System MUST show "No products in this category" for an empty category.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 95% of catalogue pages render in under 1 second.
