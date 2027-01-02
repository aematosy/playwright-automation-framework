import { test, expect } from '@sites/saucedemo/fixtures';

// Estos tests parten SIN sesion y sin trace: el trace guardaria la contrasena en claro.
test.use({ storageState: { cookies: [], origins: [] }, trace: 'off' });

test.describe('Login', { tag: ['@auth', '@regression'] }, () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  test(
    'login exitoso con usuario estandar',
    { tag: ['@smoke', '@critical'] },
    async ({ loginPage, inventoryPage, users }) => {
      await loginPage.login(users.standard);
      await inventoryPage.waitUntilLoaded();
      await inventoryPage.expectUrl(/inventory\.html/);
    },
  );

  test('usuario bloqueado muestra error', { tag: '@negative' }, async ({ loginPage, users }) => {
    await loginPage.login(users.locked);
    await loginPage.expectError('Sorry, this user has been locked out.');
  });

  test('credenciales invalidas muestran error', { tag: '@negative' }, async ({ loginPage, users }) => {
    await loginPage.login({ username: users.standard.username, password: 'incorrecta' });
    await loginPage.expectError('Username and password do not match');
  });

  const missing = [
    { caso: 'usuario vacio', creds: { username: '', password: 'cualquiera' }, msg: 'Username is required' },
    {
      caso: 'password vacio',
      creds: { username: 'standard_user', password: '' },
      msg: 'Password is required',
    },
  ];
  for (const { caso, creds, msg } of missing) {
    test(`validacion: ${caso}`, { tag: '@negative' }, async ({ loginPage }) => {
      await loginPage.login(creds);
      await loginPage.expectError(msg);
    });
  }

  test('logout regresa al login', async ({ loginPage, inventoryPage, users }) => {
    await loginPage.login(users.standard);
    await inventoryPage.waitUntilLoaded();
    await inventoryPage.header.logout();
    await loginPage.expectLoggedOut();
  });

  test('acceso directo sin sesion es rechazado', { tag: '@negative' }, async ({ page, loginPage }) => {
    await page.goto('./inventory.html');
    await loginPage.expectError("You can only access '/inventory.html' when you are logged in.");
    await expect(page).toHaveURL('/');
  });
});
