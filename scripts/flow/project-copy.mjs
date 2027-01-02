import fs from 'node:fs';
import path from 'node:path';

const SKIP = /^(node_modules|\.git|reports|test-results|blob-report|allure-.*|playwright-report|recordings)$/;

/** Copia el proyecto a una carpeta vacia, con node_modules enlazado. Incluye .env y la sesion guardada. */
export function copyProject(target) {
  for (const entry of fs.readdirSync('.').filter((name) => !SKIP.test(name))) {
    fs.cpSync(entry, path.join(target, entry), { recursive: true });
  }
  fs.symlinkSync(path.resolve('node_modules'), path.join(target, 'node_modules'), 'junction');
}
