import { test, expect } from '@sites/device-settings/fixtures';

test.describe('Informacion del dispositivo', { tag: ['@native', '@smoke'] }, () => {
  test('muestra la version del sistema', async ({ aboutScreen }) => {
    await aboutScreen.openFromHome();
    expect(await aboutScreen.systemVersion()).toMatch(/\d+/);
  });
});
