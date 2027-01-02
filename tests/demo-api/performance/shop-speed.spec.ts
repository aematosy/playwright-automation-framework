import { test, expect } from '@sites/demo-api/fixtures';
import { CONDITIONS, GOOD_INTERACTION, GOOD_SPEED, expectFast, measureSpeed } from '@core/pageSpeed';

test.describe('Velocidad de la tienda', { tag: '@performance' }, () => {
  test('se muestra y reacciona rapido', async ({ page, shopPage }) => {
    const speed = await measureSpeed(page, {
      open: () => shopPage.open(),
      interact: async () => {
        await shopPage.addToCart('Product 7');
        await expect(shopPage.cartStatus).toHaveText('1 product in the cart');
      },
    });
    await expectFast(speed, { ...GOOD_SPEED, ...GOOD_INTERACTION });
  });

  test('tambien en un telefono con 4G lento', async ({ page, shopPage }) => {
    const speed = await measureSpeed(page, {
      open: () => shopPage.open(),
      conditions: CONDITIONS.phone,
      runs: 3,
    });
    await expectFast(speed);
  });
});
