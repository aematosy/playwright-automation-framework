#!/usr/bin/env node
// Comprueba que el sitio de SITE responde, para distinguir una caida externa de un fallo de test.
import { readSiteEnv } from './site-env.mjs';

const ATTEMPTS = 3;
const { SITE: site, ENV: envName } = process.env;
if (!site) {
  console.error('Falta SITE');
  process.exit(1);
}
const file = readSiteEnv(site, envName, ['.env']);
const get = (key) => process.env[key] || file[key];
const url = (process.argv[2] === 'api' && get('API_URL')) || get('BASE_URL');

if (get('WEB_SERVER')) {
  console.log('Comprobacion omitida: Playwright arranca la aplicacion');
  process.exit(0);
}
if (get('PROXY_SERVER')) {
  console.log('Comprobacion omitida: el sitio se alcanza a traves de un proxy');
  process.exit(0);
}

let reason = 'BASE_URL no esta definida';
for (let attempt = 1; url && attempt <= ATTEMPTS; attempt++) {
  try {
    const { status } = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (status < 500) {
      console.log(`${url} responde (HTTP ${status})`);
      process.exit(0);
    }
    reason = `HTTP ${status}`;
  } catch (error) {
    reason = error.cause?.code ?? error.message;
    // Un certificado propio demuestra que el servidor responde; los tests deciden si lo aceptan.
    if (get('IGNORE_HTTPS_ERRORS') === 'true' && /CERT|SIGNATURE/.test(reason)) {
      console.log(`${url} responde (certificado propio: ${reason})`);
      process.exit(0);
    }
  }
  if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 3_000 * attempt));
}

const message = `Dependencia externa no disponible: ${site} (${url}): ${reason}`;
console.error(process.env.GITHUB_ACTIONS ? `::error title=Sitio no disponible::${message}` : message);
process.exit(1);
