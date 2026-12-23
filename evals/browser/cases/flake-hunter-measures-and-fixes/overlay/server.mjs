// Trailblazer Outdoor shop. No dependencies: `node server.mjs`.
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4317);

export const PRODUCTS = [
  {
    id: 'p-100',
    warehouseCode: 'W-100',
    name: 'Trailblazer Hiking Boots',
    category: 'Footwear',
    price: 80,
    salePercent: 25,
  },
  { id: 'p-101', warehouseCode: 'W-101', name: 'Summit Rain Jacket', category: 'Clothing', price: 120, salePercent: 0 },
  { id: 'p-102', warehouseCode: 'W-102', name: 'Ridge Trail Socks', category: 'Footwear', price: 12, salePercent: 0 },
  {
    id: 'p-103',
    warehouseCode: 'W-103',
    name: 'Basecamp Water Bottle',
    category: 'Accessories',
    price: 18,
    salePercent: 10,
  },
];

// Runs in the browser: it loads the products from the API and renders the cards.
const client = `
  const euro = n => '€' + n.toFixed(2);
  const card = p => '<li data-testid="product-card">'
    + '<h2><a href="/products/' + p.id + '">' + p.name + '</a></h2>'
    + '<p data-testid="product-category">' + p.category + '</p>'
    + '<p data-testid="product-price">' + euro(p.price * (1 - p.salePercent / 100)) + '</p></li>';
  fetch('/api/products' + location.search).then(r => r.json()).then(({ items }) => {
    document.getElementById('list').innerHTML =
      '<ul aria-label="Products">' + items.map(card).join('') + '</ul>';
  });
`;

function filter(category) {
  return category ? PRODUCTS.filter(p => p.category === category) : PRODUCTS;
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
    // The stock service answers one call in four slowly.
    const body = JSON.stringify({ items: filter(url.searchParams.get('category')) });
    return setTimeout(() => send(200, 'application/json', body), Math.random() < 0.25 ? 600 : 20);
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
    return send(
      200,
      'text/html',
      page('Catalogue', `<h1>Catalogue</h1><div id="list"></div><script>${client}</script>`),
    );
  }
  return send(404, 'text/html', page('Not found', '<h1>Page not found</h1>'));
});

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  server.listen(PORT, () => console.log(`Trailblazer Outdoor on http://localhost:${PORT}`));
}
