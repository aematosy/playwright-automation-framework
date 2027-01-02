import { test, expect } from '@sites/orangehrm/fixtures';
import { NO_SESSION } from '@sites/orangehrm/session';
import { appCredentials } from '@core/env';

// Sesion propia: cerrar la guardada romperia los demas tests. Sin trace, que guardaria la contrasena.
test.use({ storageState: NO_SESSION, trace: 'off' });

const { username, password } = appCredentials();

test.describe('Login', { tag: ['@auth', '@regression'] }, () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  test(
    'entrar y cerrar sesion',
    { tag: ['@smoke', '@critical'] },
    async ({ loginPage, dashboardPage, restrictedPage }) => {
      await loginPage.login({ username, password });
      await dashboardPage.waitUntilLoaded();
      await dashboardPage.expectUrl(/\/dashboard\/index$/);

      await dashboardPage.userMenu.open();
      await dashboardPage.userMenu.expectOptions(['About', 'Support', 'Change Password', 'Logout']);
      await dashboardPage.userMenu.logout();
      await loginPage.waitUntilLoaded();
      await loginPage.expectCurrent();

      // Sin sesion, una pagina privada vuelve al login.
      await restrictedPage.visit('./dashboard/index');
      await loginPage.expectCurrent();
    },
  );

  const rejected = [
    { caso: 'clave incorrecta', user: { username, password: 'incorrecta' } },
    { caso: 'clave con otras mayusculas', user: { username, password: password.toUpperCase() } },
    { caso: 'usuario con espacios alrededor', user: { username: ` ${username} `, password } },
  ];
  for (const { caso, user } of rejected) {
    test(`rechaza ${caso}`, { tag: ['@critical', '@negative'] }, async ({ loginPage }) => {
      await loginPage.login(user);
      await loginPage.expectRejected('Invalid credentials');
    });
  }

  const incomplete = [
    {
      caso: 'usuario y clave vacios',
      user: { username: '', password: '' },
      missing: ['username', 'password'],
      valid: [],
    },
    { caso: 'clave vacia', user: { username, password: '' }, missing: ['password'], valid: ['username'] },
    {
      caso: 'solo espacios',
      user: { username: '   ', password: '   ' },
      missing: ['username', 'password'],
      valid: [],
    },
  ] as const;
  for (const { caso, user, missing, valid } of incomplete) {
    test(`campos obligatorios: ${caso}`, { tag: '@negative' }, async ({ loginPage, requestLog }) => {
      await loginPage.login(user);
      for (const field of missing) await loginPage[field].expectError('Required');
      for (const field of valid) await loginPage[field].expectNoError();
      await loginPage.expectCurrent();
      // Volver a cargar da tiempo a ver un envio indebido, que saldria despues de los errores.
      await loginPage.open();
      expect(requestLog.count('POST', '/auth/validate')).toBe(0);
    });
  }
});
