import { test, expect } from '@sites/toolshop/fixtures';
import { expectStatus } from '@core/api';
import { holdRequests, simulateFault } from '@core/faults';
import { knownDefect } from '@core/knownDefect';
import { DOOR, buildStreet } from '@sites/toolshop/data/orders';

// Ningun pedido de este archivo llega al servidor: la peticion se corta o se retiene en el navegador.
const ORDER = { method: 'POST', path: '/invoices' } as const;

test.describe('Fallos en la compra', { tag: ['@shop', '@regression', '@negative'] }, () => {
  test.beforeEach(async ({ carts, createCart, productForSale, checkoutPage }) => {
    const cartId = await createCart();
    await expectStatus(await carts.add(cartId, productForSale.id, 1), 200);
    await checkoutPage.openWithCart(cartId, 1);
    await checkoutPage.continueToAddress();
  });

  test.describe('al confirmar', { tag: '@critical' }, () => {
    test.beforeEach(async ({ checkoutPage, address }) => {
      await checkoutPage.enterDoor(DOOR);
      await checkoutPage.continueToPayment(address);
      await checkoutPage.payOnDelivery();
    });

    test('un doble clic en Confirm envia un solo pedido', async ({ page, checkoutPage }) => {
      const { hits } = await holdRequests(page, ORDER);
      await checkoutPage.doubleClickConfirm();
      await expect.poll(hits).toBeGreaterThan(0);
      await knownDefect('un doble clic en Confirm envia el pedido dos veces', 'Received: 2', async () =>
        expect(hits()).toBe(1),
      );
    });

    test('si el servidor falla al confirmar, el cliente recibe un aviso', async ({ page, checkoutPage }) => {
      const { hits } = await simulateFault(page, ORDER, { status: 500, body: { message: 'Error simulado' } });
      await checkoutPage.confirm();
      await expect.poll(hits).toBe(1);
      await knownDefect('un error 500 al confirmar no muestra ningun aviso', 'element(s) not found', () =>
        checkoutPage.toast.expectError(),
      );
    });

    test('si no hay red al confirmar, el cliente recibe un aviso', async ({ page, checkoutPage }) => {
      const { hits } = await simulateFault(page, ORDER, 'sin-red');
      await checkoutPage.confirm();
      await expect.poll(hits).toBe(1);
      await knownDefect('confirmar sin red no muestra ningun aviso', 'element(s) not found', () =>
        checkoutPage.toast.expectError(),
      );
    });
  });

  test('el autorrelleno no cambia la calle que escribio el cliente', async ({
    page,
    checkoutPage,
    address,
  }) => {
    const street = buildStreet();
    const { hits, release } = await holdRequests(page, { method: 'GET', path: '/postcode-lookup' });
    await checkoutPage.enterDoor(DOOR);
    await expect.poll(hits).toBeGreaterThan(0);
    await checkoutPage.enterStreet(street);
    await checkoutPage.expectStreet(street);

    release();
    // La provincia estaba vacia: que se rellene demuestra que la respuesta ya se aplico.
    await checkoutPage.expectState(address.state);
    await knownDefect('el autorrelleno cambia la calle ya escrita', `Received: "${address.street}"`, () =>
      checkoutPage.expectStreet(street),
    );
  });
});
