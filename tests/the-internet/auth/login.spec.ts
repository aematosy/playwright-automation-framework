import { appCredentials } from '@core/env';
import { test } from '@sites/the-internet/fixtures';

// Sin trace: guardaria la contrasena en claro.
test.use({ trace: 'off' });

test.describe('Login', { tag: ['@auth', '@critical', '@regression'] }, () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  test('login correcto abre el area privada', { tag: '@smoke' }, async ({ loginPage, securePage }) => {
    const credentials = appCredentials();
    await loginPage.login(credentials);
    await securePage.waitUntilLoaded();
    await securePage.expectUrl('./secure');
    await securePage.messages.expectMessage('You logged into a secure area!');
    await securePage.expectTitle('Secure Area');
    await securePage.expectLoggedInAs(credentials.username);
  });

  const rejected = [
    { caso: 'contrasena incorrecta', change: { password: 'incorrecta' }, msg: 'Your password is invalid!' },
    { caso: 'usuario inexistente', change: { username: 'noexiste' }, msg: 'Your username is invalid!' },
  ];
  for (const { caso, change, msg } of rejected) {
    test(`login rechazado: ${caso}`, { tag: '@negative' }, async ({ loginPage }) => {
      await loginPage.login({ ...appCredentials(), ...change });
      await loginPage.messages.expectMessage(msg);
      await loginPage.expectUrl('./login');
    });
  }

  test('logout cierra la sesion y protege el area privada', async ({ loginPage, securePage, page }) => {
    await loginPage.login(appCredentials());
    await securePage.waitUntilLoaded();
    await securePage.logout();
    await loginPage.waitUntilLoaded();
    await loginPage.expectUrl('./login');
    await loginPage.messages.expectMessage('You logged out of the secure area!');

    // Sin securePage.open(): se espera la redireccion al login.
    await page.goto('./secure');
    await loginPage.expectUrl('./login');
    await loginPage.messages.expectMessage('You must login to view the secure area!');
  });
});
