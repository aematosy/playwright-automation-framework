import { test } from '@sites/toolshop/fixtures';
import { customerCredentials } from '@sites/toolshop/session';

// Sin trace: guardaria la contrasena y el token en claro.
test.use({ trace: 'off' });

test.describe('Login', { tag: ['@auth', '@critical', '@regression'] }, () => {
  test.describe('sin sesion', () => {
    test.use({ visitor: true });

    test(
      'el cliente inicia sesion y entra en su cuenta',
      { tag: '@smoke' },
      async ({ loginPage, accountPage, customer }) => {
        await loginPage.open();
        await loginPage.login(customerCredentials());
        await accountPage.waitUntilLoaded();
        await accountPage.expectUrl('./account');
        await accountPage.header.expectLoggedInAs(`${customer.first_name} ${customer.last_name}`);
      },
    );
  });

  test('la sesion guardada abre la cuenta sin pasar por el login', async ({ accountPage, customer }) => {
    await accountPage.open();
    await accountPage.expectUrl('./account');
    await accountPage.header.expectLoggedInAs(`${customer.first_name} ${customer.last_name}`);
  });
});
