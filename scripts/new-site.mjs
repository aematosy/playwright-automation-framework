#!/usr/bin/env node
// Uso: npm run new:site -- <nombre> <https://url-base> [web|api|full]
import fs from 'node:fs';
import path from 'node:path';

const [name, baseUrl, type = 'web'] = process.argv.slice(2);
// El nombre se usa como identificador TypeScript: empieza por letra y sin guiones sueltos.
if (
  !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name ?? '') ||
  !/^https?:$/.test(URL.parse(baseUrl ?? '')?.protocol ?? '') ||
  !['web', 'api', 'full'].includes(type)
) {
  console.error('Uso: npm run new:site -- <nombre> <https://url-base> [web|api|full]');
  console.error('<nombre>: minusculas, numeros y guiones, empezando por letra (ej. mi-app2)');
  console.error('web: paginas (por defecto) · api: servicios · full: ambos');
  process.exit(1);
}
const hasWeb = type !== 'api';
const hasApi = type !== 'web';
const root = path.resolve(import.meta.dirname, '..');
const cap = name.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
const lines = (...items) => items.filter((item) => item !== false).join('\n') + '\n';
const w = (rel, content) => {
  const f = path.join(root, rel);
  if (fs.existsSync(f)) return console.log(`= existe ${rel}`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  console.log(`+ ${rel}`);
};

w(
  `env/${name}.env`,
  lines(
    '# Todas las opciones: .env.example. Sin credenciales reales: van en .env o en secretos de CI.',
    `BASE_URL=${baseUrl}`,
    type === 'full' && '# Solo si la API esta en otra direccion:\n# API_URL=',
  ),
);

if (hasWeb) {
  w(
    `src/sites/${name}/pages/HomePage.ts`,
    `import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class HomePage extends BasePage {
  readonly path = '/';
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.locator('body'); // TODO: locator unico de la pagina
  }
}
`,
  );
  w(
    `tests/${name}/home.spec.ts`,
    `import { test, expect } from '@sites/${name}/fixtures';

test.describe('Home', { tag: ['@smoke', '@regression'] }, () => {
  test('carga la pagina principal', async ({ homePage, page }) => {
    await homePage.open();
    await expect(page).toHaveTitle(/.+/);
  });
});
`,
  );
}

if (hasApi) {
  w(
    `src/sites/${name}/api/${cap}Service.ts`,
    `import { APIRequestContext, APIResponse } from '@playwright/test';

/** Un metodo por endpoint, con rutas sin barra inicial. Devuelve la respuesta sin validar. */
export class ${cap}Service {
  constructor(private readonly request: APIRequestContext) {}

  // TODO: sustituir por un endpoint real
  root(): Promise<APIResponse> {
    return this.request.get('');
  }
}
`,
  );
  w(
    `tests/${name}/api/root.spec.ts`,
    `import { test } from '@sites/${name}/fixtures';
import { expectStatus } from '@core/api';

test.describe('API ${cap}', { tag: ['@api', '@smoke', '@regression'] }, () => {
  test('la API responde', async ({ service }) => {
    await expectStatus(await service.root(), 200);
  });
});
`,
  );
}

w(
  `src/sites/${name}/fixtures.ts`,
  lines(
    `import { test as base, expect } from '@core/fixtures';`,
    hasApi && `import { ${cap}Service } from './api/${cap}Service';`,
    hasWeb && `import { HomePage } from './pages/HomePage';`,
    '',
    `type ${cap}Fixtures = {`,
    hasWeb && '  homePage: HomePage;',
    hasApi && `  service: ${cap}Service;`,
    '};',
    '',
    `export const test = base.extend<${cap}Fixtures>({`,
    hasWeb && '  homePage: ({ page }, use) => use(new HomePage(page)),',
    hasApi && `  service: ({ apiRequest }, use) => use(new ${cap}Service(apiRequest)),`,
    '});',
    '',
    'export { expect };',
  ),
);

console.log(`\nListo. Ejecuta: SITE=${name} npx playwright test --project=${hasWeb ? 'chromium' : 'api'}`);
if (hasWeb) {
  console.log(
    `Si requiere login, define APP_USERNAME/APP_PASSWORD y crea tests/${name}/auth.setup.ts: la sesion se activa sola.`,
  );
}
