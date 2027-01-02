import { test, expect } from '@sites/demo-api/fixtures';
import { PROFILES, expectWithin, runLoad } from '@core/performance';

// Limites holgados para que valgan en cualquier equipo. En una aplicacion real salen de sus requisitos.
test.describe('Rendimiento de la tienda', { tag: '@performance' }, () => {
  test('carga: el catalogo responde a tiempo', async () => {
    const result = await runLoad(PROFILES.load, { path: 'products' });
    await expectWithin(result, { p95: 300, errorRate: 0.1, minPerSecond: 100 });
  });

  test('estres: los pedidos se crean sin errores con 100 conexiones', async () => {
    const order = { path: 'orders', method: 'POST', body: { productId: 7 }, status: 201 } as const;
    const result = await runLoad(PROFILES.stress, order);
    await expectWithin(result, { p95: 500, errorRate: 0.1 });
  });

  test('pico: el servicio se recupera al bajar la carga', async () => {
    const { errorRate, stages } = await runLoad(PROFILES.spike, { path: 'products/7' });
    expect(errorRate).toBeLessThanOrEqual(0.1);
    await expectWithin(stages[2], { p95: 300 });
  });

  test('resistencia: responde igual de bien al cabo del tiempo', async () => {
    const result = await runLoad(PROFILES.soak, { path: 'products' });
    await expectWithin(result, { p95: 300, p99: 500, errorRate: 0.1 });
  });
});
