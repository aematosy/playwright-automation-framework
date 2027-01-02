import { APIRequestContext, TestInfo, test as base, expect } from '@playwright/test';
import { apiUrl, env, httpCredentials } from './env';
import { attachLocatorHints } from './locatorHints';
import type { NativeApp, Platform } from './native';

type CoreFixtures = {
  /** Cliente de la API (API_URL o, si falta, BASE_URL). Sirve tambien dentro de un test Web. */
  apiRequest: APIRequestContext;
  /** App nativa abierta en el dispositivo del proyecto (android o ios). */
  app: NativeApp;
};

async function attachNativeEvidence(app: NativeApp, testInfo: TestInfo): Promise<void> {
  const [image, source] = await Promise.all([app.screenshot(), app.source()]);
  await testInfo.attach('pantalla', { body: Buffer.from(image, 'base64'), contentType: 'image/png' });
  await testInfo.attach('elementos', { body: source, contentType: 'application/xml' });
}

/**
 * Fixtures comunes a cualquier sitio. Cada sitio extiende este `test`
 * con sus propios Page Objects (ver src/sites/<sitio>/fixtures.ts).
 */
export const test = base.extend<CoreFixtures>({
  apiRequest: async ({ playwright, ignoreHTTPSErrors, extraHTTPHeaders, proxy }, use) => {
    const request = await playwright.request.newContext({
      baseURL: apiUrl,
      httpCredentials: httpCredentials(apiUrl),
      ignoreHTTPSErrors,
      extraHTTPHeaders,
      proxy,
    });
    await use(request);
    await request.dispose();
  },

  app: [
    async ({}, use, testInfo) => {
      const platform = testInfo.project.name;
      if (platform !== 'android' && platform !== 'ios')
        throw new Error('La fixture app solo existe en los proyectos android e ios');
      // Se carga aqui para que los tests Web y API no esperen por el cliente de Appium.
      const { openApp } = await import('./native');
      const app = await openApp(platform satisfies Platform);
      try {
        await use(app);
        if (testInfo.status !== testInfo.expectedStatus) {
          // Con el dispositivo caido no hay evidencia que tomar, y su error no debe tapar el del test.
          await attachNativeEvidence(app, testInfo).catch(() => {});
        }
      } finally {
        await app.close().catch((error) => {
          if (testInfo.status === testInfo.expectedStatus) throw error;
        });
      }
    },
    { timeout: env.NATIVE_START_TIMEOUT },
  ],

  // Adjunta a cada test que falle la consola, los errores de pagina y los localizadores parecidos.
  page: async ({ page }, use, testInfo) => {
    const consoleErrors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
    page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));
    await use(page);
    if (testInfo.status === testInfo.expectedStatus) return;
    // Una pista que no se puede calcular no debe tapar el fallo del test.
    await attachLocatorHints(page, testInfo).catch(() => {});
    if (consoleErrors.length) {
      await testInfo.attach('browser-console-errors', {
        body: consoleErrors.join('\n'),
        contentType: 'text/plain',
      });
    }
  },
});

export { expect };
