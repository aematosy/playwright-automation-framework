#!/usr/bin/env node
// Control de calidad de un spec nuevo o modificado. Uso: SITE=<sitio> npm run flow:verify -- <archivo.spec.ts> [--all-browsers]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readSiteEnv } from '../site-env.mjs';
import { FORBIDDEN } from './patterns.mjs';
import { folderOf, projectOf } from './project-of.mjs';

const args = process.argv.slice(2);
const spec = args.find((a) => !a.startsWith('--'));
const own = fs.existsSync('.env') ? readSiteEnv('', '', ['.env']) : {};
const site = process.env.SITE || own.SITE;
const normalized = spec && path.relative('.', spec).split(path.sep).join('/');
if (!site || !normalized || !fs.existsSync(normalized) || !normalized.startsWith(`tests/${site}/`)) {
  console.error('Uso: SITE=<sitio> npm run flow:verify -- tests/<sitio>/<archivo>.spec.ts [--all-browsers]');
  process.exit(1);
}
const target = projectOf(normalized);
if (target.reason) {
  console.log(`NO VERIFICADO: ${target.reason}`);
  process.exit(1);
}
/** Una prueba de rendimiento ya repite miles de peticiones: tres pasadas solo la alargan. */
const times = folderOf(normalized) === 'performance' ? 1 : 3;

const run = (command, commandArgs, env = {}) =>
  new Promise((resolve) => {
    const child = spawn(command, commandArgs, {
      shell: process.platform === 'win32',
      env: { ...process.env, SITE: site, FORCE_COLOR: '0', ...env },
    });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => resolve({ ok: false, output: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0, output: output.trim() }));
  });

/** Archivos del sitio y patrones no permitidos, con archivo y linea. */
function forbidden() {
  const files = [
    normalized,
    ...['pages', 'components', 'api'].flatMap((folder) => {
      const dir = `src/sites/${site}/${folder}`;
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir, { recursive: true })
        .map((f) => `${dir}/${f}`)
        .filter((f) => f.endsWith('.ts'));
    }),
  ];
  const values = { ...readSiteEnv(site, process.env.ENV, ['.env']), ...process.env };
  const secrets = Object.entries(values)
    .filter(([key, value]) => /PASSWORD|SECRET|TOKEN|API_?KEY/i.test(key) && value?.length >= 6)
    .map(([, value]) => value);
  return files.flatMap((file) =>
    fs
      .readFileSync(file, 'utf-8')
      .split('\n')
      .flatMap((text, i) => {
        const found = FORBIDDEN.filter(([pattern]) => pattern.test(text)).map(([, reason]) => reason);
        if (secrets.some((s) => text.includes(s))) found.push('credencial escrita en el codigo');
        return found.map((reason) => `${file}:${i + 1} ${reason}`);
      }),
  );
}

// Un sitio compartido puede limitar la carga con WORKERS.
const workers = Math.min(
  3,
  Number(process.env.WORKERS || readSiteEnv(site, process.env.ENV, ['.env']).WORKERS) || 3,
);

const results = [];
const report = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS       ' : 'NO CONFORME'} ${name}`);
  if (!ok && detail)
    console.log(
      detail
        .split('\n')
        .slice(0, 25)
        .map((l) => `            ${l}`)
        .join('\n'),
    );
};

const [types, lint, duplicates] = await Promise.all([
  run('tsc', ['--noEmit']),
  run('eslint', ['src', 'tests']),
  run('node', ['scripts/flow/plan.mjs', '--check']),
]);
report('Tipos', types.ok, types.output);
report('Lint', lint.ok, lint.output);
report('Sin localizadores duplicados', duplicates.ok, duplicates.output);
const problems = forbidden();
report('Sin patrones prohibidos ni credenciales', !problems.length, problems.join('\n'));

// Carpeta temporal: las evidencias de la verificacion solo se conservan si falla.
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-verify-'));
const assertionsFile = path.join(workDir, 'aserciones.json');
const projects =
  !folderOf(normalized) && args.includes('--all-browsers')
    ? ['chromium', 'firefox', 'webkit']
    : [target.project];
const tests = await run(
  'playwright',
  [
    'test',
    normalized,
    ...projects.map((p) => `--project=${p}`),
    `--repeat-each=${times}`,
    '--retries=0',
    `--workers=${workers}`,
    `--output=${path.join(workDir, 'test-results')}`,
    '--add-reporter=./scripts/flow/assertion-reporter.mjs',
  ],
  {
    ...target.env,
    ASSERTIONS_FILE: assertionsFile,
    CI: '',
    // Propia: la del sitio es la que usa `npm run test:failed`.
    PLAYWRIGHT_LAST_RUN_OUTPUT_FILE: path.join(workDir, '.last-run.json'),
  },
);
report(
  times > 1 ? `Pasa ${times} veces seguidas (${projects.join(', ')})` : `Pasa (${projects.join(', ')})`,
  tests.ok,
  tests.output.split('\n').slice(-25).join('\n'),
);

const counts = fs.existsSync(assertionsFile) ? JSON.parse(fs.readFileSync(assertionsFile, 'utf-8')) : {};
if (tests.ok) fs.rmSync(workDir, { recursive: true, force: true });
const empty = Object.entries(counts).filter(([, n]) => !n);
report(
  'Cada test tiene aserciones, ademas de que la pagina carga (si son las correctas lo decide la revision)',
  Object.keys(counts).length > 0 && !empty.length,
  empty.map(([title]) => `sin aserciones de resultado: ${title}`).join('\n') || 'no se ejecuto ningun test',
);

const failed = results.filter((ok) => !ok).length;
if (!tests.ok) console.log(`Evidencias: ${workDir}`);
console.log(failed ? `\nRESULTADO: NO CONFORME (${failed} de ${results.length})` : '\nRESULTADO: PASS');
process.exit(failed ? 1 : 0);
