import { test, expect } from '@sites/saucedemo/fixtures';
import { DataFactory } from '@utils/dataFactory';

test.describe('Checkout E2E', { tag: ['@e2e', '@regression'] }, () => {
  test(
    'compra completa de dos productos',
    { tag: ['@smoke', '@critical'] },
    async ({
      inventoryPage,
      cartPage,
      checkoutInfoPage,
      checkoutOverviewPage,
      checkoutCompletePage,
      products,
    }) => {
      const chosen = products.slice(0, 2);
      await inventoryPage.open();
      await inventoryPage.addMany(chosen.map((p) => p.name));
      await inventoryPage.header.openCart();
      await cartPage.checkout();

      await checkoutInfoPage.waitUntilLoaded();
      await checkoutInfoPage.fillInfo(DataFactory.person());
      await checkoutInfoPage.continue();

      await checkoutOverviewPage.waitUntilLoaded();
      const expected = chosen.reduce((s, p) => s + p.price, 0);
      await expect.poll(() => checkoutOverviewPage.subtotal()).toBeCloseTo(expected, 2);
      expect(await checkoutOverviewPage.total()).toBeCloseTo(
        (await checkoutOverviewPage.subtotal()) + (await checkoutOverviewPage.tax()),
        2,
      );
      await checkoutOverviewPage.finish();

      await checkoutCompletePage.expectOrderConfirmed();
      await checkoutCompletePage.backHome();
      await inventoryPage.waitUntilLoaded();
      await inventoryPage.header.expectCartCount(0);
    },
  );

  test(
    'checkout exige datos del cliente',
    { tag: '@negative' },
    async ({ inventoryPage, cartPage, checkoutInfoPage, products }) => {
      await inventoryPage.open();
      await inventoryPage.addToCart(products[0].name);
      await inventoryPage.header.openCart();
      await cartPage.checkout();
      await checkoutInfoPage.continue();
      await checkoutInfoPage.expectError('First Name is required');
      await checkoutInfoPage.fillInfo({ firstName: 'Ana', lastName: '', postalCode: '' });
      await checkoutInfoPage.continue();
      await checkoutInfoPage.expectError('Last Name is required');
      await checkoutInfoPage.fillInfo({ firstName: 'Ana', lastName: 'Perez', postalCode: '' });
      await checkoutInfoPage.continue();
      await checkoutInfoPage.expectError('Postal Code is required');
    },
  );
});
