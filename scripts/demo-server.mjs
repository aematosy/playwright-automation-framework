#!/usr/bin/env node
// API y pagina minimas en memoria para las pruebas de rendimiento: la carga nunca sale de este equipo.
// Uso: node scripts/demo-server.mjs [puerto]
import http from 'node:http';

const port = Number(process.argv[2] ?? 4010);
const products = Array.from({ length: 50 }, (_, i) => ({
  id: i + 1,
  name: `Product ${i + 1}`,
  price: 5 + i,
}));
const MAX_BODY = 10_000;
let orders = 0;

const shop = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Demo shop</title>
<link rel="icon" href="data:,">
<style>
  body { font: 16px/1.5 system-ui; max-width: 40rem; margin: 2rem auto; padding: 0 1rem }
  ul { padding: 0; list-style: none }
  li { display: flex; justify-content: space-between; height: 3rem }
</style>
<h1>Demo shop</h1>
<p>A small local page to measure how fast it loads and reacts.</p>
<p role="status">The cart is empty</p>
<ul></ul>
<script type="module">
  const products = await (await fetch('products')).json();
  let inCart = 0;
  document.querySelector('ul').append(...products.map(({ name, price }) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.textContent = 'Add ' + name + ' to cart';
    button.onclick = () => {
      inCart += 1;
      document.querySelector('[role=status]').textContent = inCart + (inCart === 1 ? ' product' : ' products') + ' in the cart';
    };
    item.append(name + ' · $' + price, button);
    return item;
  }));
</script>
</html>`;

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

const readJson = async (req) => {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > MAX_BODY) return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

http
  .createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const id = /^\/products\/(\d+)$/.exec(pathname)?.[1];
    if (req.method === 'GET' && pathname === '/') return send(res, 200, { status: 'ok' });
    if (req.method === 'GET' && pathname === '/shop') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(shop);
    }
    if (req.method === 'GET' && pathname === '/products') return send(res, 200, products);
    if (req.method === 'GET' && id) {
      const product = products[Number(id) - 1];
      return product ? send(res, 200, product) : send(res, 404, { error: 'Product not found' });
    }
    if (req.method === 'POST' && pathname === '/orders') {
      const product = products[(await readJson(req))?.productId - 1];
      if (!product) return send(res, 400, { error: 'Unknown product' });
      orders += 1;
      return send(res, 201, { id: orders, total: product.price });
    }
    return send(res, 404, { error: 'Not found' });
  })
  .listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
