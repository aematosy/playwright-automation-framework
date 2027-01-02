#!/usr/bin/env node
// Consulta los reportes guardados en reports/<RUN_ID>/. Uso: node scripts/report.mjs <comando> [argumento]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { generateAllure, prepareAllure } from './allure.mjs';

const ROOT = 'reports';
const MERGED = '_unido';
const USAGE = `Uso: node scripts/report.mjs <comando>
  list                 ejecuciones guardadas, de la mas reciente a la mas antigua
  html [RUN_ID]        abre el reporte HTML (por defecto, el ultimo)
  allure [RUN_ID]      genera y abre Allure
  allure-generate [RUN_ID]
  failures [RUN_ID]    errores de una ejecucion, agrupados y con sus evidencias
  flaky                tests con resultados distintos entre las ejecuciones guardadas
  merge [carpeta]      une los blobs de una suite dividida (por defecto, blob-report)`;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const run = (command, args, env = {}) => {
  const { status, error } = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...env },
  });
  if (error) fail(`No se pudo ejecutar ${command}: usa los scripts "npm run report:*"`);
  if (status !== 0) process.exit(status ?? 1);
};

/** Una ejecucion es una carpeta con reporte HTML; se ordenan por la fecha de ese reporte. */
const runs = () =>
  (fs.existsSync(ROOT) ? fs.readdirSync(ROOT) : [])
    .map((id) => ({ id, html: path.join(ROOT, id, 'html', 'index.html') }))
    .filter(({ html }) => fs.existsSync(html))
    .map(({ id, html }) => ({ id, date: fs.statSync(html).mtimeMs }))
    .sort((a, b) => b.date - a.date)
    .map(({ id }) => id);

const pick = (id) => {
  const all = runs();
  if (!all.length) fail('No hay ejecuciones guardadas en reports/');
  if (id && !all.includes(id)) fail(`No existe la ejecucion "${id}". Consulta: npm run report:list`);
  return path.join(ROOT, id ?? all[0]);
};

const results = (id) => {
  const file = path.join(ROOT, id, 'results.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')) : undefined;
};

const [command, argument] = process.argv.slice(2);

if (command === 'list') {
  for (const id of runs()) {
    const stats = results(id)?.stats;
    const totals = stats
      ? `estables ${stats.expected}, intermitentes ${stats.flaky}, fallidos ${stats.unexpected}`
      : '(sin results.json)';
    console.log(`${id}  ${totals}`);
  }
} else if (command === 'html') {
  run('playwright', ['show-report', path.join(pick(argument), 'html')]);
} else if (command === 'allure' || command === 'allure-generate') {
  const dir = pick(argument);
  // Cada combinacion de sitios tiene su tendencia: mezclarlas mostraria saltos que no existen.
  const report = generateAllure(
    dir,
    (sites) => process.env.ALLURE_HISTORY || path.join(ROOT, '.tendencia', sites.join('+') || 'otros'),
    run,
  );
  console.log(`Allure: ${report}`);
  if (command === 'allure') run('allure', ['open', path.dirname(report)]);
} else if (command === 'merge') {
  const id = `${new Date().toISOString().replace(/[:.]/g, '-').replace('Z', '')}${MERGED}`;
  run('playwright', ['merge-reports', '-c', 'playwright.merge.config.ts', argument ?? 'blob-report'], {
    MERGE_DIR: path.join(ROOT, id),
  });
  const { expected, flaky, unexpected } = results(id).stats;
  if (!(expected + flaky + unexpected)) fail('Ningun test ejecutado: revisa el filtro usado');
  prepareAllure(path.join(ROOT, id));
  console.log(`Reporte: ${path.join(ROOT, id, 'html')}`);
} else if (command === 'failures') {
  const dir = pick(argument);
  const data = results(path.basename(dir));
  if (!data) fail(`${dir} no tiene results.json`);
  const groups = new Map();
  let executed = 0;
  const visit = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        if (test.status !== 'skipped') executed++;
        if (test.status !== 'unexpected' && test.status !== 'flaky') continue;
        const last = test.results.findLast((r) => r.error) ?? test.results[0];
        // Los errores incluyen colores ANSI
        const message = (last.error?.message ?? last.status).replace(/\u001b\[\d+m/g, '');
        // Misma causa aunque cambien los numeros o los textos.
        const key = message.split('\n')[0].replace(/\d+/g, 'N');
        const group = groups.get(key) ?? { message, tests: [] };
        group.tests.push({ spec, test, last });
        groups.set(key, group);
      }
    }
    suite.suites?.forEach(visit);
  };
  data.suites.forEach(visit);
  const total = [...groups.values()].reduce((n, g) => n + g.tests.length, 0);
  console.log(
    `${path.basename(dir)}: ${total} de ${executed} tests con fallos, ${groups.size} errores distintos`,
  );
  data.errors?.forEach((e) => console.log(`\nERROR GENERAL: ${e.message}`));
  for (const { message, tests } of groups.values()) {
    console.log(`\n## ${tests.length} test(s)\n${message.split('\n').slice(0, 14).join('\n')}`);
    for (const { spec, test, last } of tests) {
      const at = last.error?.location;
      const where = at ? `${path.relative('.', at.file)}:${at.line}` : `${spec.file}:${spec.line}`;
      console.log(
        `- [${test.projectName}] ${spec.title} (${test.status === 'flaky' ? 'INTERMITENTE' : 'FALLA'}) ${where}`,
      );
      for (const a of last.attachments.filter(
        (x) => x.path && /context|screenshot|trace|console/.test(x.name),
      )) {
        console.log(
          `    ${a.name}: ${path.relative('.', a.path)}${fs.existsSync(a.path) ? '' : ' (ya no existe)'}`,
        );
      }
    }
  }
} else if (command === 'flaky') {
  const history = new Map();
  // Los reportes unidos repiten los tests de sus partes.
  const ids = runs().filter((id) => !id.endsWith(MERGED));
  for (const id of ids) {
    const data = results(id);
    if (!data) continue;
    const visit = (suite) => {
      for (const spec of suite.specs ?? []) {
        for (const test of spec.tests) {
          if (test.status === 'skipped') continue;
          // Sin numero de linea: cambia al editar el archivo.
          const key = `${data.config.metadata?.SITE} [${test.projectName}] ${spec.file} > ${spec.title}`;
          const entry = history.get(key) ?? { expected: 0, flaky: 0, unexpected: 0 };
          entry[test.status]++;
          history.set(key, entry);
        }
      }
      suite.suites?.forEach(visit);
    };
    data.suites.forEach(visit);
  }
  // Un test que falla siempre no es intermitente: es un fallo.
  const unstable = [...history].filter(([, e]) => e.flaky || (e.expected && e.unexpected));
  console.log(`${unstable.length} de ${history.size} tests inestables en ${ids.length} ejecuciones`);
  for (const [key, e] of unstable.sort(([, a], [, b]) => b.flaky + b.unexpected - a.flaky - a.unexpected)) {
    console.log(`  ${key}\n    estable ${e.expected}, intermitente ${e.flaky}, fallido ${e.unexpected}`);
  }
} else {
  fail(USAGE);
}
