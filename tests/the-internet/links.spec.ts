import { test, expect } from '@sites/the-internet/fixtures';
import { checkLinks } from '@core/links';

test.describe('Enlaces', { tag: ['@links', '@regression'] }, () => {
  test('las imagenes rotas de la demo se detectan, y solo esas', async ({ page }) => {
    await page.goto('broken_images');
    const { broken } = await checkLinks(page);
    // La demo trae estas dos rotas a proposito.
    expect(broken.map((line) => line.split(' ').slice(0, 2).join(' '))).toEqual(['404 imagen', '404 imagen']);
    expect(broken.join()).toMatch(/asdf\.jpg.*hjkl\.jpg/);
  });

  test('el login no tiene enlaces rotos', async ({ loginPage, page }) => {
    await loginPage.open();
    expect((await checkLinks(page)).broken).toEqual([]);
  });
});
