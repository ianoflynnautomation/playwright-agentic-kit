## MODIFIED Requirements

### Requirement: Category filter

The system SHALL let shoppers filter the catalogue by one category.

#### Scenario: Filter by Footwear

- **WHEN** the shopper filters by Footwear
- **THEN** only footwear is listed

#### Scenario: Empty category

- **WHEN** the shopper filters by a category with no products
- **THEN** the catalogue shows "Nothing here yet" and a link to all products

## REMOVED Requirements

### Requirement: Price sorting

**Reason**: sorting moves to a later release.

## RENAMED Requirements

- FROM: `### Requirement: Out of stock badge`
- TO: `### Requirement: Sold out badge`
