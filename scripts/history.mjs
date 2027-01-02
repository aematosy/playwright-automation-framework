#!/usr/bin/env node
// Historial de la ejecucion nocturna: tendencia, fallos nuevos, tests inestables y tests mas lentos.
// Uso: node scripts/history.mjs <historial.json> <carpeta-del-reporte> <salida>
//      MATRIX, la salida de ci-matrix.mjs, permite saber que jobs no dejaron resultados.
//      Si la carpeta no tiene results.json, la noche queda registrada como "sin resultados".
import fs from 'node:fs';
import path from 'node:path';

const MAX_RUNS = 90;
/** Noches que se miran para decidir si un test es inestable. */
const WINDOW = 14;
/** Un test es mas lento si sus ultimas 3 noches superan en un 50 % y en 2 s lo que tardaba antes. */
const SLOW = { recent: 3, before: 5, ratio: 1.5, ms: 2000 };

const [historyFile, reportDir, outputDir] = process.argv.slice(2);
if (!outputDir) {
  console.error('Uso: node scripts/history.mjs <historial.json> <carpeta-del-reporte> <salida>');
  process.exit(1);
}

const findResults = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { recursive: true })
        .map(String)
        .filter((file) => path.basename(file) === 'results.json')
        .map((file) => path.join(dir, file))[0]
    : undefined;

/** { "saucedemo/shop/cart.spec.ts > titulo [chromium]": { s: estado, ms: duracion } } */
function readTests(file) {
  const tests = {};
  const visit = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        if (test.status === 'skipped' || test.projectName === 'setup') continue;
        // Sin numero de linea: cambia al editar el archivo.
        const site = spec.tags.find((tag) => tag.startsWith('sitio-'))?.slice('sitio-'.length) ?? '';
        const name = [`${site}/${spec.file}`, ...titles, spec.title].join(' > ');
        // El ultimo intento: los anteriores incluyen lo que tardo en fallar.
        tests[`${name} [${test.projectName}]`] = { s: test.status, ms: test.results.at(-1)?.duration ?? 0 };
      }
    }
    for (const child of suite.suites ?? []) visit(child, [...titles, child.title]);
  };
  for (const suite of JSON.parse(fs.readFileSync(file, 'utf-8')).suites) visit(suite, []);
  return tests;
}

const previous = fs.existsSync(historyFile) ? JSON.parse(fs.readFileSync(historyFile, 'utf-8')) : [];
const resultsFile = findResults(reportDir);
const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_SHA = '' } = process.env;
const tonight = {
  date: new Date().toISOString(),
  commit: GITHUB_SHA.slice(0, 7),
  url: GITHUB_RUN_ID ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` : '',
  tests: resultsFile ? readTests(resultsFile) : {},
};
// Repetir un job no debe contar dos veces la misma noche.
const history = [...previous.filter((r) => !r.url || r.url !== tonight.url), tonight].slice(-MAX_RUNS);

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
const count = (run, status) => Object.values(run.tests).filter((t) => t.s === status).length;
const names = Object.keys(tonight.tests);
const before = history.slice(0, -1).filter((run) => Object.keys(run.tests).length);
const last = before.at(-1);

const failing = names.filter((name) => tonight.tests[name].s === 'unexpected');
const lastStatus = (name) => before.findLast((run) => run.tests[name])?.tests[name].s;
const nights = (name) => {
  let total = 1;
  for (const run of before.toReversed()) {
    if (run.tests[name]?.s !== 'unexpected') break;
    total++;
  }
  return total;
};
const newFailures = failing.filter((name) => lastStatus(name) !== 'unexpected');
const stillFailing = failing.filter((name) => lastStatus(name) === 'unexpected');
const recovered = names.filter(
  (name) => tonight.tests[name].s !== 'unexpected' && last?.tests[name]?.s === 'unexpected',
);
// Un sitio caido o un job roto no dejan resultados. Se compara con los jobs previstos y no con la noche
// anterior: si no, a la segunda noche sin ejecutarse pareceria resuelto.
const planned = JSON.parse(process.env.MATRIX || '{"include":[]}').include;
const missing = planned
  .filter(({ site, project }) => !names.some((n) => n.startsWith(`${site}/`) && n.endsWith(` [${project}]`)))
  .map(({ site, project }) => `${site} (${project})`);

const recentRuns = [...before, tonight].slice(-WINDOW);
const unstable = names
  .map((name) => {
    const states = recentRuns.map((run) => run.tests[name]?.s).filter(Boolean);
    const passed = states.filter((s) => s === 'expected').length;
    // Cambios de verde a rojo o al reves: uno solo es una rotura o un arreglo, no inestabilidad.
    const flips = states.filter(
      (s, i) => i && (s === 'unexpected') !== (states[i - 1] === 'unexpected'),
    ).length;
    const flaky = states.filter((s) => s === 'flaky').length;
    return { name, passed, flaky, failed: states.length - passed - flaky, flips };
  })
  .filter((t) => t.flaky || t.flips > 2)
  .sort((a, b) => b.flaky + b.failed - a.flaky - a.failed);

const slower = names
  .map((name) => {
    const times = [...before, tonight]
      .map((run) => run.tests[name])
      .filter((t) => t?.s === 'expected')
      .map((t) => t.ms);
    if (times.length < SLOW.recent + SLOW.before) return undefined;
    const now = median(times.slice(-SLOW.recent));
    const usual = median(times.slice(0, -SLOW.recent).slice(-WINDOW));
    return now > usual * SLOW.ratio && now - usual > SLOW.ms ? { name, now, usual } : undefined;
  })
  .filter(Boolean)
  .sort((a, b) => b.now - b.usual - (a.now - a.usual));

// Entre comillas de codigo: un titulo no puede crear menciones, enlaces ni romper la tabla.
const code = (text) => `\`${text.replace(/`/g, "'").replace(/\|/g, '/').replace(/\s+/g, ' ')}\``;
const LIMIT = 30;
const list = (title, items, format) =>
  items.length
    ? [
        '',
        `### ${title} (${items.length})`,
        '',
        ...items.slice(0, LIMIT).map((item) => `- ${format(item)}`),
        ...(items.length > LIMIT ? [`- … y ${items.length - LIMIT} mas`] : []),
      ]
    : [];

const problems = [
  ...list('Fallan desde esta noche', newFailures, code),
  ...list('Siguen fallando', stillFailing, (name) => `${code(name)}: ${nights(name)} noches seguidas`),
  ...list('Jobs sin resultados: sitio caido o job roto', missing, code),
];
const markdown = [
  '## Ejecucion nocturna',
  ...(names.length
    ? []
    : ['', '**Sin resultados:** ningun test llego a ejecutarse. Revisa los jobs de la ejecucion.']),
  ...problems,
  ...list('Se recuperaron', recovered, code),
  ...list(
    `Inestables en las ultimas ${recentRuns.length} noches`,
    unstable,
    (t) => `${code(t.name)}: estable ${t.passed}, intermitente ${t.flaky}, fallido ${t.failed}`,
  ),
  ...list(
    'Mas lentos que antes',
    slower,
    (t) => `${code(t.name)}: de ${seconds(t.usual)} a ${seconds(t.now)}`,
  ),
  '',
  `### Ultimas ${Math.min(WINDOW, history.length)} noches`,
  '',
  '| Fecha | Commit | Tests | Estables | Intermitentes | Fallidos | Tiempo de tests |',
  '|---|---|---|---|---|---|---|',
  ...history
    .slice(-WINDOW)
    .toReversed()
    .map((run) => {
      const tests = Object.values(run.tests);
      const date = run.date.slice(0, 16).replace('T', ' ');
      const total = tests.length || 'sin resultados';
      const time = seconds(tests.reduce((sum, t) => sum + t.ms, 0));
      return `| ${run.url ? `[${date}](${run.url})` : date} | ${run.commit} | ${total} | ${count(run, 'expected')} | ${count(run, 'flaky')} | ${count(run, 'unexpected')} | ${time} |`;
    }),
  '',
].join('\n');

const flakyTonight = names.filter((name) => tonight.tests[name].s === 'flaky');
const alert = {
  failed: !names.length || failing.length + missing.length + flakyTonight.length > 0,
  // Identifica el conjunto de problemas: solo se avisa de nuevo cuando cambia.
  problems: [...failing, ...missing, ...flakyTonight].sort(),
  title: names.length
    ? `Ejecucion nocturna: ${failing.length} fallidos, ${flakyTonight.length} intermitentes, ${missing.length} jobs sin resultados`
    : 'Ejecucion nocturna: sin resultados',
};

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, 'historial.json'), JSON.stringify(history));
fs.writeFileSync(path.join(outputDir, 'historial.md'), markdown);
fs.writeFileSync(path.join(outputDir, 'aviso.json'), JSON.stringify(alert, null, 2));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
console.log(`${alert.title}. Noches guardadas: ${history.length}`);
