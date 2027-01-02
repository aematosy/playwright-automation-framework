import { expectAccessible } from '@core/accessibility';
import { test } from '@sites/saucedemo/fixtures';
import { DataFactory } from '@utils/dataFactory';

test.describe('Accesibilidad', { tag: ['@a11y', '@regression'] }, () => {
  test.describe('sin sesion', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('login, tambien con un error', async ({ page, loginPage, users }) => {
      await loginPage.open();
      await expectAccessible(page);
      await loginPage.login({ ...users.standard, password: 'incorrecta' });
      await loginPage.expectError('do not match');
      await expectAccessible(page);
    });
  });

  test('catalogo y detalle', async ({ page, inventoryPage, productPage, products }) => {
    await inventoryPage.open();
    await expectAccessible(page);
    await inventoryPage.openProduct(products[0].name);
    await productPage.waitUntilLoaded();
    await expectAccessible(page);
  });

  test('carrito y compra', async ({
    page,
    inventoryPage,
    cartPage,
    checkoutInfoPage,
    checkoutOverviewPage,
    checkoutCompletePage,
    products,
  }) => {
    await inventoryPage.open();
    await inventoryPage.addToCart(products[0].name);
    await inventoryPage.header.openCart();
    await cartPage.waitUntilLoaded();
    await expectAccessible(page);

    await cartPage.checkout();
    await checkoutInfoPage.waitUntilLoaded();
    await expectAccessible(page);

    await checkoutInfoPage.fillInfo(DataFactory.person());
    await checkoutInfoPage.continue();
    await checkoutOverviewPage.waitUntilLoaded();
    await expectAccessible(page);

    await checkoutOverviewPage.finish();
    await checkoutCompletePage.expectOrderConfirmed();
    await expectAccessible(page);
  });
});
