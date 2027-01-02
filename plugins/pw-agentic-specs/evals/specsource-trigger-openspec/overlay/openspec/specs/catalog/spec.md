# Catalog

## Requirements

### Requirement: Category filter

The system SHALL let shoppers filter the catalogue by one category.

#### Scenario: Filter by Footwear

- **WHEN** the shopper filters by Footwear
- **THEN** only footwear is listed

#### Scenario: Empty category

- **WHEN** the shopper filters by a category with no products
- **THEN** the catalogue shows "No products in this category"

### Requirement: Out of stock badge

The system SHALL mark a product sold out in every size as out of stock.

#### Scenario: Sold out everywhere

- **WHEN** a product is sold out in every size
- **THEN** its card says "Out of stock"

### Requirement: Price sorting

The system SHALL let shoppers sort the catalogue by price.

#### Scenario: Cheapest first

- **WHEN** the shopper sorts by price, low to high
- **THEN** the cheapest product is listed first
