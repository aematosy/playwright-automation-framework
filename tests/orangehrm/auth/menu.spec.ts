import { test } from '@sites/orangehrm/fixtures';

test.describe('Menu lateral', { tag: '@regression' }, () => {
  test('el buscador filtra las opciones sin distinguir mayusculas', async ({ dashboardPage }) => {
    await dashboardPage.open();
    const { sideMenu } = dashboardPage;
    await sideMenu.filter('pim');
    await sideMenu.expectOptions(['PIM']);
    await sideMenu.filter('zzz');
    await sideMenu.expectOptions([]);
    await sideMenu.filter('PIM');
    await sideMenu.expectOptions(['PIM']);
  });
});
