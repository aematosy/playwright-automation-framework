#!/usr/bin/env node
// Crea un Page Object a partir de la pagina real. Uso: SITE=<sitio> npm run new:page -- <Nombre> <ruta>
import fs from 'node:fs';
import path from 'node:path';
import { chromium, selectors } from '@playwright/test';
import { readInventory } from './flow/inventory.mjs';
import { readSiteEnv } from './site-env.mjs';

const SUFFIX = {
  button: 'Button',
  link: 'Link',
  textbox: 'Field',
  searchbox: 'Field',
  spinbutton: 'Field',
  combobox: 'Select',
  listbox: 'Select',
  checkbox: 'Checkbox',
  radio: 'Radio',
  switch: 'Switch',
  slider: 'Slider',
  tab: 'Tab',
};
/** Posiciones y CSS: se rompen al mover la pagina, asi que no se proponen. */
const FRAGILE = /\.(nth|first|last)\(|(^|\.)locator\(/;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const [name, route] = process.argv.slice(2);
const values = { ...readSiteEnv('', '', ['.env']), ...process.env };
const site = values.SITE;
if (!site || !/^[A-Z][A-Za-z0-9]*$/.test(name ?? '') || !route)
  fail('Uso: SITE=<sitio> npm run new:page -- <Nombre> <ruta>   (ej. SITE=saucedemo … -- Cart /cart.html)');

const settings = { ...readSiteEnv(site, values.ENV, ['.env']), ...process.env };
if (!settings.BASE_URL) fail(`Falta BASE_URL para SITE=${site}: crea antes el sitio con npm run new:site`);
const className = name.endsWith('Page') ? name : `${name}Page`;
const file = path.join('src', 'sites', site, 'pages', `${className}.ts`);
if (fs.existsSync(file)) fail(`Ya existe ${file}: no se sobrescribe`);

const testIdAttribute = settings.TEST_ID_ATTRIBUTE || 'data-testid';
selectors.setTestIdAttribute(testIdAttribute);
const session = path.join('.auth', `${site}.json`);
const base = new URL(settings.BASE_URL);
if (!base.pathname.endsWith('/')) base.pathname += '/';

const browser = await chromium.launch();
const elements = [];
let title;
try {
  const page = await browser.newPage({
    ...(fs.existsSync(session) ? { storageState: session } : {}),
    ignoreHTTPSErrors: settings.IGNORE_HTTPS_ERRORS === 'true',
  });
  const wanted = new URL(route.replace(/^\/+/, ''), base);
  await page.goto(wanted.href);
  await page.waitForLoadState('load');
  // La interfaz puede pintarse despues de cargar: se espera a que haya algo que usar.
  await page
    .getByRole('button')
    .or(page.getByRole('link'))
    .or(page.getByRole('textbox'))
    .first()
    .waitFor({ timeout: 10_000 })
    .catch(() => {});
  if (new URL(page.url()).pathname !== wanted.pathname)
    console.warn(
      `Aviso: la pagina redirige a ${page.url()}. Si pide login, ejecuta antes los tests del sitio.`,
    );

  const visit = async (node) => {
    if (typeof node !== 'object' || node === null || node.role === 'iframe') return;
    // Las fuentes de iconos meten un caracter invisible en el nombre accesible.
    const icon = /[\uE000-\uF8FF]/g;
    const exact = !icon.test(node.name ?? '');
    if (node.name) node.name = node.name.replace(icon, '').trim();
    const isTitle = !title && node.role === 'heading' && node.name;
    if (node.ref && (SUFFIX[node.role] || isTitle)) {
      const byRole = page.getByRole(node.role, { name: node.name, ...(exact ? { exact } : {}) });
      const unique = node.name && (await byRole.count()) === 1;
      const locator = unique ? byRole : await page.getByRef(node.ref).normalize();
      let code = String(locator);
      // El atributo de test del sitio se escribe con getByTestId, como pide la regla.
      const testId = new RegExp(`^locator\\('\\[${testIdAttribute}="([^"]+)"\\]'\\)$`).exec(code)?.[1];
      if (testId) code = `getByTestId('${testId}')`;
      const element = { role: node.role, name: node.name ?? '', code, fragile: FRAGILE.test(code) };
      if (isTitle && !element.fragile) title = element;
      else if (SUFFIX[node.role]) elements.push(element);
    }
    for (const child of node.children ?? []) await visit(child);
  };
  const tree = await page.ariaSnapshotJSON({ mode: 'ai' });
  for (const node of [tree].flat()) await visit(node);
} finally {
  await browser.close();
}

const existing = new Set(
  readInventory(site, testIdAttribute)
    .flatMap((c) => [...c.members, ...c.methods.flatMap((m) => m.inline)])
    .map((l) => l.code.replace(/^(this\.)?page\./, '').replace(/,\s*exact: true/, '')),
);
const plain = (code) => code.replace(/,\s*exact: true/, '');
const reused = elements.filter((e) => existing.has(plain(e.code)));
const fragile = elements.filter((e) => e.fragile);
const usable = [
  ...new Map(elements.filter((e) => !e.fragile && !reused.includes(e)).map((e) => [e.code, e])).values(),
];
if (!usable.length && !title) fail('No se encontro ningun elemento con un localizador fiable en esa pagina');

const taken = new Set(['page', 'path', 'readyLocator', 'step', 'open', 'click', 'fill']);
const memberName = ({ role, name: text }) => {
  const words = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 4);
  const stem = words.map((w, i) => (i ? w[0].toUpperCase() : w[0].toLowerCase()) + w.slice(1).toLowerCase());
  const base_ =
    `${/^[a-z]/.test(stem[0] ?? '') ? stem.join('') : stem.length ? `${role}${stem.join('')}` : ''}${SUFFIX[role]}`.replace(
      /^[A-Z]/,
      (c) => c.toLowerCase(),
    );
  let id = base_;
  for (let n = 2; taken.has(id); n++) id = `${base_}${n}`;
  taken.add(id);
  return id;
};
const members = usable.map((e) => ({ ...e, id: memberName(e) }));
const ready = title ?? members[0];

fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(
  file,
  `import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class ${className} extends BasePage {
  readonly path = '/${route.replace(/^\/+/, '').replaceAll("'", "\\'")}';
  protected readonly readyLocator: Locator;
${members.map((m) => `  private readonly ${m.id}: Locator;`).join('\n')}

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.${ready.code};
${members.map((m) => `    this.${m.id} = page.${m.code};`).join('\n')}
  }
}
`,
);
const { format, resolveConfig } = await import('prettier');
fs.writeFileSync(
  file,
  await format(fs.readFileSync(file, 'utf-8'), { ...(await resolveConfig(file)), filepath: file }),
);

console.log(`+ ${file}: ${members.length} localizadores comprobados en la pagina real`);
const list = (heading, items) =>
  items.length &&
  console.log(`\n${heading}\n${items.map((e) => `  - ${e.role} "${e.name}": ${e.code}`).join('\n')}`);
list('Ya estan en otra clase del sitio, reutilizalos:', reused);
list('Sin un localizador fiable: pide un nombre accesible o un atributo de test.', fragile);
console.log(`\nAhora: borra lo que no uses, anade las acciones y registra ${className} en fixtures.ts.`);
