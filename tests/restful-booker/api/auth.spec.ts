import { test, expect } from '@sites/restful-booker/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { appCredentials } from '@core/env';
import { authErrorSchema, tokenSchema } from '@sites/restful-booker/api/models';

test.describe('API Auth', { tag: ['@api', '@regression'] }, () => {
  test('credenciales validas devuelven un token', { tag: ['@smoke', '@critical'] }, async ({ auth }) => {
    const response = await auth.createToken(appCredentials());
    await expectStatus(response, 200);
    await parseBody(response, tokenSchema);
  });

  // La API responde 200 tambien al rechazar (comportamiento documentado): lo que importa es que no haya token.
  test('credenciales invalidas no devuelven token', { tag: '@negative' }, async ({ auth }) => {
    const response = await auth.createToken({ username: 'admin', password: 'incorrecta' });
    await expectStatus(response, 200);
    expect(await parseBody(response, authErrorSchema)).toEqual({ reason: 'Bad credentials' });
    expect(await response.json()).not.toHaveProperty('token');
  });
});
