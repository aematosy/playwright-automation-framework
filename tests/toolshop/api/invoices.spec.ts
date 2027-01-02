import { randomUUID } from 'node:crypto';
import type { APIResponse } from '@playwright/test';
import { test, expect } from '@sites/toolshop/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { knownDefect } from '@core/knownDefect';
import { createdInvoiceSchema, foundInvoiceSchema, invoiceSchema, pageOf } from '@sites/toolshop/api/models';
import { buildOrder } from '@sites/toolshop/data/orders';

// Cada ejecucion deja 5 pedidos que no se pueden borrar: desaparecen a la hora en punto.
// `invoices` puede iniciar sesion: con `--trace on`, la contrasena quedaria en el trace.
test.use({ trace: 'off' });

const CREATED = /Received string:\s+"201"/;
// Un 401 no es un rechazo del pedido, sino una sesion caducada.
const expectRejected = async (response: APIResponse) =>
  expect(String(response.status())).toMatch(/^4(?!01)\d\d$/);

test.describe('API Invoices', { tag: ['@api', '@shop', '@critical', '@regression', '@negative'] }, () => {
  test('un carrito vacio no se puede comprar', async ({ invoices, createCart, address }) => {
    const response = await invoices.create(buildOrder(await createCart(), address));
    await knownDefect('se puede comprar un carrito vacio', CREATED, () => expectRejected(response));
  });

  test('un pedido con un carrito inexistente no deja factura', async ({ invoices, address }) => {
    const order = buildOrder(randomUUID(), address);
    await expectStatus(await invoices.create(order), 404);

    const response = await invoices.search(order.billing_street);
    await expectStatus(response, 200);
    const { data } = await parseBody(response, pageOf(foundInvoiceSchema));
    const own = data.filter((invoice) => invoice.billing_street === order.billing_street);
    await knownDefect('un pedido rechazado deja una factura', /Received length:\s+1\b/, async () =>
      expect(own).toHaveLength(0),
    );
  });

  test('un carrito ya comprado no se puede comprar otra vez', async ({
    invoices,
    carts,
    createCart,
    productForSale,
    address,
  }) => {
    const cartId = await createCart();
    await expectStatus(await carts.add(cartId, productForSale.id, 1), 200);
    const first = await invoices.create(buildOrder(cartId, address));
    await expectStatus(first, 201);
    const { id } = await parseBody(first, createdInvoiceSchema);
    const { total } = await parseBody(await invoices.get(id), invoiceSchema);
    expect(total).toBe(productForSale.price);

    const second = await invoices.create(buildOrder(cartId, address));
    await knownDefect('un carrito se puede comprar dos veces', CREATED, () => expectRejected(second));
  });

  test('un producto agotado no se puede comprar', async ({
    invoices,
    carts,
    createCart,
    outOfStock,
    address,
  }) => {
    const cartId = await createCart();
    await expectStatus(await carts.add(cartId, outOfStock.id, 1), 200);
    const response = await invoices.create(buildOrder(cartId, address));
    await knownDefect('se puede comprar un producto agotado', CREATED, () => expectRejected(response));
  });
});
