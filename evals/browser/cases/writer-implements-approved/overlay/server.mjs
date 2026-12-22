// Trailblazer Outdoor shop. No dependencies: `node server.mjs`.
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4317);

export const PRODUCTS = [
  { id: 'p-100', name: 'Trailblazer Hiking Boots', category: 'Footwear', price: 80, salePercent: 25 },
  { id: 'p-101', name: 'Summit Rain Jacket', category: 'Clothing', price: 120, salePercent: 0 },
  { id: 'p-102', name: 'Ridge Trail Socks', category: 'Footwear', price: 12, salePercent: 0 },
  { id: 'p-103', name: 'Basecamp Water Bottle', category: 'Accessories', price: 18, salePercent: 10 },
];

const salePrice = p => p.price * (1 - p.salePercent / 100);

const euro = n => `€${n.toFixed(2)}`;

function card(p) {
  const sale = p.salePercent > 0;
  return `<li data-testid="product-card">
  <h2><a href="/products/${p.id}">${p.name}</a></h2>
  <p data-testid="product-category">${p.category}</p>
  ${sale ? `<p data-testid="product-was-price"><s>${euro(p.price)}</s></p>` : ''}
  <p data-testid="product-price">${euro(sale ? salePrice(p) : p.price)}</p>
</li>`;
}

function filter(category) {
  return category ? PRODUCTS.filter(p => p.category.toLowerCase() === category.toLowerCase()) : PRODUCTS;
}

function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head>
<body><header><a href="/">Trailblazer Outdoor</a></header><main>${body}</main></body></html>`;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const send = (status, type, body) => {
    res.writeHead(status, { 'content-type': type });
    res.end(body);
  };
  if (url.pathname === '/health') return send(200, 'text/plain', 'ok');
  if (url.pathname === '/api/products') {
    return send(200, 'application/json', JSON.stringify({ items: filter(url.searchParams.get('category')) }));
  }
  const detail = /^\/api\/products\/([\w-]+)$/.exec(url.pathname);
  if (detail) {
    const p = PRODUCTS.find(x => x.id === detail[1]);
    if (!p) {
      return send(
        404,
        'application/problem+json',
        JSON.stringify({
          type: 'about:blank',
          title: 'Not Found',
          status: 404,
          detail: `No product ${detail[1]}`,
        }),
      );
    }
    return send(200, 'application/json', JSON.stringify(p));
  }
  if (url.pathname === '/') {
    const items = filter(url.searchParams.get('category'));
    const list = items.length
      ? `<ul aria-label="Products">${items.map(card).join('\n')}</ul>`
      : '<p role="status">No products match this category.</p>';
    return send(200, 'text/html', page('Catalogue', `<h1>Catalogue</h1>${list}`));
  }
  return send(404, 'text/html', page('Not found', '<h1>Page not found</h1>'));
});

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  server.listen(PORT, () => console.log(`Trailblazer Outdoor on http://localhost:${PORT}`));
}
