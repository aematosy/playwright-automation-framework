import { randomUUID } from 'node:crypto';
import { test } from '@sites/toolshop/fixtures';
import { expectStatus } from '@core/api';

// `users` y `reports` pueden iniciar sesion: con `--trace on`, la contrasena quedaria en el trace.
test.use({ trace: 'off' });

test.describe('API Permisos', { tag: ['@api', '@auth', '@critical', '@regression', '@negative'] }, () => {
  test('sin sesion no se ven ni se crean pedidos o favoritos', async ({
    anonymousInvoices,
    anonymousFavorites,
  }) => {
    await expectStatus(await anonymousInvoices.list(), 401);
    await expectStatus(await anonymousFavorites.list(), 401);
    // Sin datos validos: si un dia se admitieran sin sesion, el test fallaria sin crear nada.
    await expectStatus(await anonymousInvoices.create({}), 401);
    await expectStatus(await anonymousFavorites.add(randomUUID()), 401);
  });

  test('un cliente no accede a los datos de administracion', async ({ users, reports }) => {
    await expectStatus(await users.list(), 403);
    await expectStatus(await reports.totalSalesPerCountry(), 403);
  });
});
