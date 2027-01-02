// Configuracion de un sitio para los scripts de CI, que se ejecutan sin TypeScript.
import fs from 'node:fs';
import dotenv from 'dotenv';

export const siteEnvFile = (site, envName) => `env/${site}${envName ? `.${envName}` : ''}.env`;

/** Une los archivos del sitio con la misma prioridad que src/core/env.ts. Las variables vacias cuentan como ausentes. */
export function readSiteEnv(site, envName, extra = []) {
  const files = [...extra, ...(envName ? [siteEnvFile(site, envName)] : []), siteEnvFile(site)];
  const values = {};
  for (const file of files.filter((f) => fs.existsSync(f))) {
    for (const [key, value] of Object.entries(dotenv.parse(fs.readFileSync(file)))) {
      if (value) values[key] ??= value;
    }
  }
  return values;
}
