import { test, expect } from '@sites/demo-api/fixtures';
import { orderSchema, productSchema } from '@sites/demo-api/api/models';
import { expectStatus, parseBody } from '@core/api';

test.describe('API de la tienda', { tag: ['@api', '@smoke', '@regression'] }, () => {
  test('un pedido cuesta lo que marca el producto', async ({ store }) => {
    const productResponse = await store.product(7);
    await expectStatus(productResponse, 200);
    const product = await parseBody(productResponse, productSchema);

    const orderResponse = await store.order(product.id);
    await expectStatus(orderResponse, 201);
    expect((await parseBody(orderResponse, orderSchema)).total).toBe(product.price);
  });

  test('no acepta un producto que no existe', { tag: '@negative' }, async ({ store }) => {
    await expectStatus(await store.order(9999), 400);
  });
});
