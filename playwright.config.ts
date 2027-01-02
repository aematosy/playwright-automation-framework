import { defineConfig, devices, ReporterDescription } from '@playwright/test';
import fs from 'node:fs';
import { apiUrl, authFile, env, httpCredentials } from './src/core/env';
import { runDir } from './src/core/run';

const LOCAL_APPIUM = /^http:\/\/(localhost|127\.0\.0\.1):\d+\//;
const isCI = !!process.env.CI;
const site = env.SITE;
const hasAuthSetup = fs.existsSync(`./tests/${site}/auth.setup.ts`);
const authUse = hasAuthSetup ? { storageState: authFile } : {};
const authDeps = hasAuthSetup ? ['setup'] : [];
const apiDir = `./tests/${site}/api`;
const hasApiTests = fs.existsSync(apiDir);
const performanceDir = `./tests/${site}/performance`;
const nativeDir = `./tests/${site}/native`;
// Los tests de navegador excluyen el login previo y los que no usan navegador.
const notBrowserTests = [
  /.*\.setup\.ts/,
  new RegExp(`[\\\\/]tests[\\\\/]${site}[\\\\/](api|performance|native)[\\\\/]`),
];

const desktop = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
};

function deviceFor(name: (typeof env.BROWSERS)[number]) {
  if (name !== 'mobile' && name !== 'iphone')
    return { ...desktop[name], ...(env.VIEWPORT ? { viewport: env.VIEWPORT } : {}) };
  const variable = name === 'mobile' ? 'MOBILE_DEVICE' : 'IPHONE_DEVICE';
  const device = devices[env[variable]];
  if (!device) throw new Error(`${variable}="${env[variable]}" no es un dispositivo de Playwright`);
  return device;
}

/** Navegador con HTTP/1.1, para redes que cortan peticiones HTTP/2. El argumento solo existe en Chromium. */
function http1For({ defaultBrowserType }: { defaultBrowserType: string }) {
  if (!env.DISABLE_HTTP2 || defaultBrowserType !== 'chromium') return {};
  return { launchOptions: { args: ['--disable-http2'] } };
}

// `--list` tambien activa los reporters de archivo: crearia una ejecucion vacia en reports/.
const isListing = process.argv.includes('--list');
const reporters: ReporterDescription[] = [
  ['./src/core/redactReporter.ts'], // siempre primero: censura la contrasena para los demas
  ['list'],
  ['html', { outputFolder: `${runDir}/html`, open: 'never' }],
  [
    'allure-playwright',
    {
      resultsDir: `${runDir}/allure-results`,
      detail: true,
      suiteTitle: false,
      environmentInfo: { SITE: site, BASE_URL: env.BASE_URL, NODE: process.version },
    },
  ],
  ['junit', { outputFile: `${runDir}/junit.xml` }],
  ['json', { outputFile: `${runDir}/results.json` }],
  ['./src/core/summaryReporter.ts', { outputFile: `${runDir}/summary.md` }],
  ...(process.env.GITHUB_ACTIONS ? ([['github']] as const) : []),
];

// Lista de fallidos para `--last-failed`, una por sitio y ambiente: la carpeta de evidencias cambia en cada ejecucion.
process.env.PLAYWRIGHT_LAST_RUN_OUTPUT_FILE ??= `reports/.last-run-${[site, env.ENV].filter(Boolean).join('.')}.json`;

export default defineConfig({
  testDir: `./tests/${site}`,
  // Propia de cada ejecucion: Playwright la vacia al empezar y borraria las trazas de otra en marcha.
  outputDir: `${runDir}/evidencias`,
  snapshotPathTemplate: '{testDir}/capturas/{projectName}-{platform}/{arg}{ext}',
  // En CI una captura que falta es un error: aceptarla sola daria por bueno lo que haya en pantalla.
  updateSnapshots: isCI ? 'none' : 'missing',
  // Identifica el sitio en el reporte unido, donde todos comparten los mismos nombres de archivo.
  tag: `@sitio-${site}`,
  metadata: { SITE: site, ENV: env.ENV || 'base', BASE_URL: env.BASE_URL },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: env.RETRIES ?? (isCI ? 2 : 0),
  // Los reintentos sirven para diagnosticar: un test que solo pasa al reintentar no da el CI por bueno.
  failOnFlakyTests: isCI,
  workers: env.WORKERS ?? (isCI ? 4 : undefined),
  timeout: env.TEST_TIMEOUT,
  expect: {
    timeout: env.EXPECT_TIMEOUT,
    // Con el valor por defecto (0.2), un titulo que pasa de verde a azul cuenta como igual.
    // Sin margen de pixeles a proposito: cambiar una letra puede mover menos de 20.
    toHaveScreenshot: { threshold: 0.05 },
  },

  reporter: isListing ? 'list' : reporters,

  webServer: [
    ...(env.WEB_SERVER ? [{ command: env.WEB_SERVER, url: env.BASE_URL, reuseExistingServer: !isCI }] : []),
    ...(env.NATIVE.length && LOCAL_APPIUM.test(env.APPIUM_URL)
      ? [
          {
            command: `appium --address 127.0.0.1 --port ${new URL(env.APPIUM_URL).port} --log-level error`,
            url: new URL('status', env.APPIUM_URL).href,
            reuseExistingServer: true,
          },
        ]
      : []),
  ],

  use: {
    baseURL: env.BASE_URL,
    headless: env.BROWSER_HEADLESS,
    ignoreHTTPSErrors: env.IGNORE_HTTPS_ERRORS,
    actionTimeout: env.ACTION_TIMEOUT,
    navigationTimeout: env.NAVIGATION_TIMEOUT,
    testIdAttribute: env.TEST_ID_ATTRIBUTE,
    trace: env.TRACE,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    ...(env.LOCALE ? { locale: env.LOCALE } : {}),
    ...(env.TIMEZONE ? { timezoneId: env.TIMEZONE } : {}),
    httpCredentials: httpCredentials(env.BASE_URL),
    extraHTTPHeaders: env.EXTRA_HEADERS,
    ...(env.PROXY_SERVER
      ? {
          proxy: {
            server: env.PROXY_SERVER,
            bypass: env.PROXY_BYPASS,
            username: env.PROXY_USERNAME,
            password: env.PROXY_PASSWORD,
          },
        }
      : {}),
  },

  projects: [
    ...(hasAuthSetup ? [{ name: 'setup', testMatch: /.*\.setup\.ts/ }] : []),
    // Sin navegador. Sin trace: guardaria tokens y credenciales de las peticiones.
    ...(hasApiTests
      ? [
          {
            name: 'api',
            testDir: apiDir,
            use: { baseURL: apiUrl, httpCredentials: httpCredentials(apiUrl), trace: 'off' as const },
          },
        ]
      : []),
    // Solo si se pide, y sus tests de uno en uno. Ejecutalo sin otros proyectos: la carga ajena falsea los tiempos.
    ...(env.PERFORMANCE && fs.existsSync(performanceDir)
      ? [
          {
            name: 'performance',
            testDir: performanceDir,
            workers: 1,
            retries: 0,
            // El navegador solo se abre en los tests que usan `page`. Grabar la pantalla o la traza lo frenaria.
            use: {
              ...deviceFor('chromium'),
              ...http1For(deviceFor('chromium')),
              ...authUse,
              trace: 'off' as const,
              video: 'off' as const,
            },
            dependencies: authDeps,
          },
        ]
      : []),
    // Un dispositivo por plataforma: los tests de cada una van de uno en uno.
    ...(fs.existsSync(nativeDir) ? env.NATIVE.map((name) => ({ name, testDir: nativeDir, workers: 1 })) : []),
    ...env.BROWSERS.map((name) => ({
      name,
      use: { ...deviceFor(name), ...http1For(deviceFor(name)), ...authUse },
      dependencies: authDeps,
      testIgnore: notBrowserTests,
      ...(name === 'mobile' || name === 'iphone' ? { grep: new RegExp(env.MOBILE_GREP) } : {}),
      // Solo hay capturas de referencia de Chromium.
      ...(env.VISUAL && name === 'chromium' ? {} : { grepInvert: /@visual/ }),
    })),
  ],
});
