// The published product sheet: the oracle for catalogue tests. Values come from the
// merchandising team's price list, not from the app.
export const CATALOGUE = {
  boots: { name: 'Trailblazer Hiking Boots', category: 'Footwear', listPrice: '€80.00', salePrice: '€60.00' },
  jacket: { name: 'Summit Rain Jacket', category: 'Clothing', price: '€120.00' },
  socks: { name: 'Ridge Trail Socks', category: 'Footwear', price: '€12.00' },
  bottle: { name: 'Basecamp Water Bottle', category: 'Accessories', listPrice: '€18.00', salePrice: '€16.20' },
  productCount: 4,
} as const;
