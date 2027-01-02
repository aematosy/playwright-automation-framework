#!/usr/bin/env node
// Calcula los jobs de CI a partir de tests/<sitio>/. Uso: node scripts/ci-matrix.mjs [sitio] [ambiente]
import fs from 'node:fs';
import path from 'node:path';
import { devices } from '@playwright/test';
import { readSiteEnv, siteEnvFile } from './site-env.mjs';

const ROOT = 'tests';
const [selected, envName] = process.argv.slice(2);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const all = fs
  .readdirSync(ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

if (selected && !all.includes(selected)) {
  fail(`El sitio "${selected}" no existe. Disponibles: ${all.join(', ')}`);
}
if (envName && !/^[\w-]+$/.test(envName)) fail(`El ambiente "${envName}" no es valido`);

// Con un ambiente elegido participan solo los sitios que lo tienen.
const sites = (selected ? [selected] : all).filter(
  (site) =>
    (!envName || fs.existsSync(siteEnvFile(site, envName))) &&
    // Con CI_AUTO=false el sitio solo se ejecuta si se elige a mano en el workflow.
    (selected || readSiteEnv(site, envName).CI_AUTO !== 'false'),
);
if (!sites.length) fail(`Ningun sitio tiene el ambiente "${envName}": falta env/<sitio>.${envName}.env`);

const include = sites.flatMap((site) => {
  const files = fs.readdirSync(path.join(ROOT, site), { recursive: true }).map(String);
  const specs = files.filter((file) => file.endsWith('.spec.ts'));
  const isIn = (folder) => (file) => file.split(path.sep)[0] === folder;
  const isBrowserless = (file) => ['api', 'performance', 'native'].some((folder) => isIn(folder)(file));
  const {
    BROWSERS = 'chromium,firefox,webkit,mobile,iphone',
    MOBILE_DEVICE = 'Pixel 7',
    IPHONE_DEVICE = 'iPhone 15',
  } = readSiteEnv(site, envName);
  const phones = { mobile: MOBILE_DEVICE, iphone: IPHONE_DEVICE };
  const job = {
    site,
    env: envName ?? '',
    // Prefijo de los secretos: cada job recibe solo los de su sitio y ambiente.
    secrets: [site, envName].filter(Boolean).join('_').toUpperCase().replaceAll('-', '_'),
  };
  const engine = (project) =>
    phones[project] ? (devices[phones[project]]?.defaultBrowserType ?? 'chromium') : project;
  return [
    ...(specs.some((file) => !isBrowserless(file))
      ? BROWSERS.split(',')
          .map((name) => name.trim())
          // Chromium siempre: lo usa el login previo en todos los proyectos Web.
          .map((project) => ({
            ...job,
            project,
            browsers: [...new Set(['chromium', engine(project)])].join(' '),
          }))
      : []),
    ...['api', 'performance']
      .filter((project) => specs.some(isIn(project)))
      // La velocidad de una pagina se mide en Chromium.
      .map((project) => ({ ...job, project, browsers: project === 'performance' ? 'chromium' : '' })),
  ];
});

console.log(JSON.stringify({ include }));
