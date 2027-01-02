import { test } from '@sites/saucedemo/fixtures';

test.describe('Carrito', { tag: ['@shop', '@regression'] }, () => {
  test(
    'el carrito refleja los productos agregados',
    { tag: '@smoke' },
    async ({ inventoryPage, cartPage, products }) => {
      const chosen = [products[0].name, products[2].name];
      await inventoryPage.open();
      await inventoryPage.addMany(chosen);
      await inventoryPage.header.openCart();
      await cartPage.waitUntilLoaded();
      await cartPage.expectItems(chosen);
    },
  );

  test('quitar un producto desde el carrito', async ({ inventoryPage, cartPage, products }) => {
    await inventoryPage.open();
    await inventoryPage.addMany([products[0].name, products[1].name]);
    await inventoryPage.header.openCart();
    await cartPage.remove(products[0].name);
    await cartPage.expectItems([products[1].name]);
    await cartPage.header.expectCartCount(1);
  });
});
