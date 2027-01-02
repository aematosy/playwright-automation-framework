import { test } from '@sites/toolshop/fixtures';

test.use({ visitor: true });

test.describe('Acceso sin sesion', { tag: ['@auth', '@critical', '@regression', '@negative'] }, () => {
  test('un visitante que abre la cuenta llega al login', async ({ accountPage, loginPage }) => {
    await accountPage.visit();
    await loginPage.waitUntilLoaded();
    await loginPage.expectUrl('./auth/login');
  });
});
