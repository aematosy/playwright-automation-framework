import { test, expect } from '@sites/toolshop/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { customerSchema, tokenSchema } from '@sites/toolshop/api/models';
import { customerCredentials } from '@sites/toolshop/session';

// En el archivo y no solo en el proyecto: asi la contrasena tampoco queda en el trace con `--trace on`.
test.use({ trace: 'off' });

test.describe('API Users', { tag: ['@api', '@auth', '@regression'] }, () => {
  test(
    'el login devuelve un token de 5 minutos',
    { tag: ['@smoke', '@critical'] },
    async ({ anonymousUsers }) => {
      const response = await anonymousUsers.login(customerCredentials());
      await expectStatus(response, 200);
      const { expires_in } = await parseBody(response, tokenSchema);
      expect(expires_in).toBe(300);
    },
  );

  test('el token identifica al cliente que inicio sesion', { tag: '@smoke' }, async ({ users }) => {
    const response = await users.me();
    await expectStatus(response, 200);
    const { email } = await parseBody(response, customerSchema);
    expect(email).toBe(customerCredentials().username);
  });

  test('sin token no se ven los datos del cliente', { tag: '@negative' }, async ({ anonymousUsers }) => {
    const response = await anonymousUsers.me();
    await expectStatus(response, 401);
    expect(await response.json()).toEqual({ message: 'Unauthorized' });
  });
});
