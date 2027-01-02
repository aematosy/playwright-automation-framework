import { test } from '@sites/toolshop/fixtures';
import { expectStatus } from '@core/api';
import { knownDefect } from '@core/knownDefect';

test.use({ visitor: true });

test.describe('Carrito', { tag: ['@shop', '@regression'] }, () => {
  test(
    'un producto se puede quitar del carrito con el teclado',
    { tag: '@a11y' },
    async ({ carts, createCart, productForSale, checkoutPage }) => {
      const cartId = await createCart();
      await expectStatus(await carts.add(cartId, productForSale.id, 2), 200);
      await checkoutPage.openWithCart(cartId, 2);
      // Tambien demuestra que la fila esta en pantalla: lo que falta es el control para quitarla.
      await checkoutPage.expectQuantity(productForSale.name, 2);

      // WCAG 2.1.1 y 4.1.2. axe no lo detecta: es un <a> sin href, rol ni nombre.
      await knownDefect('el control para quitar un producto no admite teclado', 'Received: 0', () =>
        checkoutPage.expectRemovableWithKeyboard(productForSale.name),
      );
    },
  );
});
