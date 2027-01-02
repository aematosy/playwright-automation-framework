import { test, expect } from '@sites/toolshop/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { knownDefect } from '@core/knownDefect';
import type { CartsService } from '@sites/toolshop/api/CartsService';
import { Cart, Product, cartSchema } from '@sites/toolshop/api/models';

const readCart = async (carts: CartsService, id: string): Promise<Cart> => {
  const response = await carts.get(id);
  await expectStatus(response, 200);
  return parseBody(response, cartSchema);
};

/** Linea del carrito con los datos del catalogo. */
const line = ({ id, name, price }: Product, quantity: number) => ({ quantity, product: { id, name, price } });

test.describe('API Carts', { tag: ['@api', '@shop', '@regression'] }, () => {
  test(
    'se puede agregar, cambiar y quitar un producto',
    { tag: ['@smoke', '@critical'] },
    async ({ carts, createCart, productForSale }) => {
      const cartId = await createCart();

      await expectStatus(await carts.add(cartId, productForSale.id, 2), 200);
      expect((await readCart(carts, cartId)).cart_items).toEqual([line(productForSale, 2)]);

      await expectStatus(await carts.setQuantity(cartId, productForSale.id, 3), 200);
      expect((await readCart(carts, cartId)).cart_items).toEqual([line(productForSale, 3)]);

      await expectStatus(await carts.removeProduct(cartId, productForSale.id), 204);
      expect((await readCart(carts, cartId)).cart_items).toEqual([]);
    },
  );

  test('el carrito admite de 1 a 99 unidades de un producto', async ({
    carts,
    createCart,
    productForSale,
  }) => {
    for (const quantity of [1, 99]) {
      await test.step(`${quantity} unidades`, async () => {
        const cartId = await createCart();
        await expectStatus(await carts.add(cartId, productForSale.id, quantity), 200);
        expect((await readCart(carts, cartId)).cart_items).toEqual([line(productForSale, quantity)]);
      });
    }
  });

  test(
    'el carrito rechaza cantidades no validas y conserva lo que tenia',
    { tag: '@negative' },
    async ({ carts, createCart, productForSale }) => {
      const cartId = await createCart();
      const add = (quantity: number) => carts.add(cartId, productForSale.id, quantity);
      const change = (quantity: number) => carts.setQuantity(cartId, productForSale.id, quantity);
      // Con cantidades validas las dos peticiones funcionan: el rechazo se debe a la cantidad, no a la ruta.
      await expectStatus(await add(1), 200);
      await expectStatus(await change(2), 200);

      for (const quantity of [0, 100, 1.5, -1]) {
        const status = String((await add(quantity)).status());
        expect(status, `Agregar ${quantity} deberia rechazarse`).toMatch(/^4\d\d$/);
      }
      for (const quantity of [0, 100, 1.5]) {
        const status = String((await change(quantity)).status());
        expect(status, `Cambiar a ${quantity} deberia rechazarse`).toMatch(/^4\d\d$/);
      }
      // Una sola lectura al final: ningun intento puede deshacer lo que cambiara otro.
      expect((await readCart(carts, cartId)).cart_items).toEqual([line(productForSale, 2)]);
    },
  );

  test(
    'agregar varias veces no supera el maximo de 99 unidades',
    { tag: '@negative' },
    async ({ carts, createCart, productForSale }) => {
      const cartId = await createCart();
      await expectStatus(await carts.add(cartId, productForSale.id, 60), 200);
      expect((await readCart(carts, cartId)).cart_items).toEqual([line(productForSale, 60)]);

      // Sin comprobar la respuesta: seria correcto tanto rechazarlo como dejarlo en 99.
      await carts.add(cartId, productForSale.id, 60);
      const { cart_items } = await readCart(carts, cartId);
      const units = cart_items.reduce((total, { quantity }) => total + quantity, 0);
      await knownDefect('el maximo de 99 se supera agregando varias veces', /Received:\s+120\b/, async () =>
        expect(units).toBeLessThanOrEqual(99),
      );
    },
  );

  test(
    'combinar alquiler y producto descuenta un 15 % hasta quitar el alquiler',
    { tag: '@critical' },
    async ({ carts, createCart, productForSale, rental }) => {
      const cartId = await createCart();
      await expectStatus(await carts.add(cartId, productForSale.id, 1), 200);
      expect((await readCart(carts, cartId)).additional_discount_percentage).toBeNull();

      await expectStatus(await carts.add(cartId, rental.id, 1), 200);
      expect((await readCart(carts, cartId)).additional_discount_percentage).toBe(15);

      await expectStatus(await carts.removeProduct(cartId, rental.id), 204);
      const cart = await readCart(carts, cartId);
      expect(cart.additional_discount_percentage).toBeNull();
      expect(cart.cart_items).toEqual([line(productForSale, 1)]);
    },
  );
});
