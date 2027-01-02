import { expectSameLook } from '@core/visual';
import { test } from '@sites/saucedemo/fixtures';
import { DataFactory } from '@utils/dataFactory';

/** Hoja de estilos que pide saucedemo. Si cambia de fuentes, la direccion sera otra y el cambio se vera. */
const FONTS_URL = 'https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500';

test.describe('Aspecto visual', { tag: ['@visual', '@regression'] }, () => {
  test.beforeEach(async ({ page }) => {
    // El pie muestra el ano actual: sin una fecha fija, las capturas dejarian de valer cada 1 de enero.
    await page.clock.setFixedTime(new Date('2026-06-01T12:00:00Z'));
    // Google sirve a veces otra version de la fuente (2 de 40 cargas) y desplaza los titulos medio pixel.
    await page.route(
      (url) => url.href === FONTS_URL,
      (route) =>
        route.fulfill({ path: 'src/sites/saucedemo/data/google-fonts.css', contentType: 'text/css' }),
    );
  });

  test.describe('sin sesion', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('login, tambien con un error', async ({ page, loginPage }) => {
      await loginPage.open();
      await expectSameLook(page, 'login');
      await loginPage.login({ username: '', password: '' });
      await loginPage.expectError('Username is required');
      await expectSameLook(page, 'login-error');
    });
  });

  test('catalogo y detalle', async ({ page, inventoryPage, productPage, products }) => {
    await inventoryPage.open();
    await expectSameLook(page, 'catalogo');
    await inventoryPage.openProduct(products[0].name);
    await productPage.waitUntilLoaded();
    await expectSameLook(page, 'detalle');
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
    await expectSameLook(page, 'carrito');

    await cartPage.checkout();
    await checkoutInfoPage.waitUntilLoaded();
    await expectSameLook(page, 'compra-datos');

    await checkoutInfoPage.fillInfo(DataFactory.person());
    await checkoutInfoPage.continue();
    await checkoutOverviewPage.waitUntilLoaded();
    await expectSameLook(page, 'compra-resumen');

    await checkoutOverviewPage.finish();
    await checkoutCompletePage.expectOrderConfirmed();
    await expectSameLook(page, 'compra-confirmada');
  });
});
