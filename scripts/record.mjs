#!/usr/bin/env node
// Graba un recorrido con la configuracion y la sesion del sitio. Uso: SITE=<sitio> npm run record -- [ruta]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { readSiteEnv } from './site-env.mjs';

const [route = ''] = process.argv.slice(2);
const values = { ...readSiteEnv('', '', ['.env']), ...process.env };
const site = values.SITE;
const settings = site ? { ...readSiteEnv(site, values.ENV, ['.env']), ...process.env } : {};
if (!settings.BASE_URL) {
  console.error('Uso: SITE=<sitio> npm run record -- [ruta]');
  process.exit(1);
}
const base = settings.BASE_URL.replace(/\/*$/, '/');
const session = path.join('.auth', `${site}.json`);
const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
const output = path.join('recordings', `${site}-${stamp}.ts`);
fs.mkdirSync('recordings', { recursive: true });

const { status } = spawnSync(
  process.execPath,
  [
    path.join('node_modules', '@playwright', 'test', 'cli.js'),
    'codegen',
    `--output=${output}`,
    `--test-id-attribute=${settings.TEST_ID_ATTRIBUTE || 'data-testid'}`,
    ...(fs.existsSync(session) ? [`--load-storage=${session}`] : []),
    ...(settings.IGNORE_HTTPS_ERRORS === 'true' ? ['--ignore-https-errors'] : []),
    new URL(route.replace(/^\/+/, ''), base).href,
  ],
  { stdio: 'inherit' },
);
if (fs.existsSync(output))
  console.log(
    `\nGrabado en ${output} (fuera de Git: puede contener lo que escribiste).\n` +
      `Conviertelo en un test del framework: /write-test a partir de ${output}`,
  );
process.exit(status ?? 1);
