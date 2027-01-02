#!/usr/bin/env node
// Estado de la calidad: que hay cubierto, que no se usa, defectos conocidos, historial nocturno y CI.
// Solo lee. No ejecuta tests ni abre las aplicaciones.
// Uso: npm run -s report:quality -- [sitio] [--history <carpeta con historial.json e historial.md>] [--offline]
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { readSiteEnv } from './site-env.mjs';
import { readUsage } from './usage.mjs';

const TAGS = ['@smoke', '@critical', '@negative', '@a11y', '@visual'];
/** GitHub retrasa la nocturna varias horas: con mas de dos dias, falta alguna noche. */
const STALE_HOURS = 48;
const USAGE = 'Uso: npm run -s report:quality -- [sitio] [--history <carpeta>] [--offline]';

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: { history: { type: 'string' }, offline: { type: 'boolean' } },
  });
} catch (error) {
  fail(`${error.message}\n${USAGE}`);
}
const { values: options, positionals } = args;
const allSites = fs
  .readdirSync('tests', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const [selected] = positionals;
if (positionals.length > 1) fail(USAGE);
if (selected && !allSites.includes(selected)) {
  fail(`El sitio "${selected}" no existe. Disponibles: ${allSites.join(', ')}`);
}
const sites = selected ? [selected] : allSites;

const exec = promisify(execFile);
const run = async (command, params, env = {}) => {
  const { stdout } = await exec(command, params, {
    encoding: 'utf-8',
    env: { ...process.env, ...env },
    shell: command === 'playwright' && process.platform === 'win32',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 60_000,
  });
  return stdout;
};

// Entre comillas de codigo: un titulo no puede crear enlaces ni romper una tabla.
const code = (text) => `\`${String(text).replace(/`/g, "'").replace(/\|/g, '/').replace(/\s+/g, ' ')}\``;
const table = (head, rows) => [
  `| ${head.join(' | ')} |`,
  `|${'---|'.repeat(head.length)}`,
  ...rows.map((row) => `| ${row.join(' | ')} |`),
];

/** Tests de un sitio, con el mismo nombre que usa scripts/history.mjs. */
async function listTests(site) {
  const ciEnv = readSiteEnv(site);
  const output = await run('playwright', ['test', '--list', '--reporter=json'], {
    SITE: site,
    // Los navegadores del CI, no los de `.env` o la terminal: si no, pareceria que faltan tests.
    BROWSERS: ciEnv.BROWSERS ?? 'chromium,firefox,webkit,mobile,iphone',
    MOBILE_GREP: ciEnv.MOBILE_GREP ?? '@smoke',
    // En local estan apagados, pero el CI los ejecuta.
    VISUAL: 'true',
  });
  const tests = [];
  const visit = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      const projects = spec.tests.map((t) => t.projectName).filter((name) => name !== 'setup');
      if (!projects.length) continue;
      const name = [`${site}/${spec.file}`, ...titles, spec.title].join(' > ');
      tests.push({
        site,
        file: `tests/${site}/${spec.file}`,
        line: spec.line,
        title: spec.title,
        tags: spec.tags.map((tag) => `@${tag.replace(/^@/, '')}`),
        projects,
        keys: projects.map((project) => `${name} [${project}]`),
        disabled: spec.tests
          .flatMap((t) => t.annotations)
          .find(({ type }) => ['skip', 'fixme', 'fail'].includes(type))?.type,
      });
    }
    for (const child of suite.suites ?? []) visit(child, [...titles, child.title]);
  };
  for (const suite of JSON.parse(output.slice(output.indexOf('{'))).suites) visit(suite, []);
  return tests;
}

/** dueno/repositorio en GitHub, o undefined si el proyecto no esta ahi. */
async function repository() {
  const url = await run('git', ['remote', 'get-url', 'origin']);
  return /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\s*$/.exec(url)?.[1];
}

/** Descarga el ultimo historial. Solo de main y de este repositorio: un fork podria subir otro igual. */
async function downloadHistory(repo, folder) {
  const { artifacts } = JSON.parse(
    await run('gh', ['api', `repos/${repo}/actions/artifacts?name=historial-nocturno&per_page=100`]),
  );
  const [latest] = artifacts
    .filter(
      ({ expired, workflow_run: from }) =>
        !expired && from.head_branch === 'main' && from.head_repository_id === from.repository_id,
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (!latest) return undefined;
  const id = String(latest.workflow_run.id);
  await run('gh', ['run', 'download', id, '-R', repo, '-n', 'historial-nocturno', '-D', folder]);
  return folder;
}

function readHistory(folder) {
  const nights = JSON.parse(fs.readFileSync(path.join(folder, 'historial.json'), 'utf-8'));
  if (!Array.isArray(nights) || !nights.every((night) => night?.tests && Date.parse(night.date))) {
    throw new Error('historial.json no tiene el formato esperado');
  }
  return { nights, report: fs.readFileSync(path.join(folder, 'historial.md'), 'utf-8') };
}

/** Ultimas ejecuciones lanzadas a mano: es lo unico que hay de los sitios con CI_AUTO=false. */
async function manualRuns(repo) {
  const runs = JSON.parse(
    await run('gh', [
      ...['run', 'list', '-R', repo, '--event', 'workflow_dispatch', '--branch', 'main', '--limit', '8'],
      ...['--json', 'databaseId,url,createdAt,status'],
    ]),
  ).filter(({ status }) => status === 'completed');
  return Promise.all(
    runs.map(async ({ databaseId, url, createdAt }) => {
      const { jobs } = JSON.parse(
        await run('gh', ['run', 'view', String(databaseId), '-R', repo, '--json', 'jobs']),
      );
      return { url, createdAt, jobs };
    }),
  );
}

async function readGithub() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'calidad-'));
  try {
    const repo = await repository();
    if (!repo) throw new Error('sin repositorio en GitHub');
    const [history, runs, issues, manual] = await Promise.allSettled([
      downloadHistory(repo, folder).then((found) => (found ? readHistory(found) : null)),
      run('gh', [
        ...['run', 'list', '-R', repo, '--branch', 'main', '--event', 'push', '--limit', '1'],
        ...['--json', 'status,conclusion,headSha,url'],
      ]).then((text) => JSON.parse(text)[0] ?? null),
      run('gh', [
        ...['issue', 'list', '-R', repo, '--label', 'ejecucion-nocturna', '--state', 'open'],
        ...['--json', 'number,title,url,createdAt'],
      ]).then(JSON.parse),
      manualRuns(repo),
    ]);
    // undefined: no se pudo consultar. null o []: se consulto y no hay nada.
    return { history: history.value, ci: runs.value, issues: issues.value, manual: manual.value };
  } catch {
    return {};
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

/** Fecha del commit que escribio esa linea; asi se ve cuanto lleva abierto un defecto. */
async function lineDate(file, line) {
  try {
    const blame = await run('git', ['blame', '--porcelain', '-L', `${line},${line}`, '--', file]);
    if (/^0{40} /.test(blame)) return 'sin confirmar';
    return new Date(Number(/^author-time (\d+)$/m.exec(blame)[1]) * 1000).toISOString().slice(0, 10);
  } catch {
    // Un archivo que aun no esta en Git no tiene fecha; cualquier otro error es que no se pudo consultar.
    return changes?.includes('?? ') && !(await run('git', ['ls-files', '--', file]).catch(() => file))
      ? 'sin confirmar'
      : 'NO VERIFICADO';
  }
}

const github = options.offline ? Promise.resolve({}) : readGithub();
const [lists, { history: remoteHistory, ci, issues, manual }, commit, changes] = await Promise.all([
  Promise.allSettled(sites.map(listTests)),
  github,
  run('git', ['rev-parse', '--short', 'HEAD']).then(
    (text) => text.trim(),
    () => undefined,
  ),
  run('git', ['status', '--porcelain']).then(
    (text) => text.trim(),
    () => undefined,
  ),
]);
let history = remoteHistory;
if (options.history) {
  try {
    history = readHistory(options.history);
  } catch (error) {
    fail(`No se pudo leer el historial de ${options.history}: ${error.message}`);
  }
}
const { usage, defects } = readUsage();
const unlisted = sites.filter((_, i) => lists[i].status === 'rejected');
const tests = lists.flatMap((list) => list.value ?? []);
const of = (site) => tests.filter((test) => test.site === site);

// Una noche sin resultados no dice nada de los tests: se usa la ultima que si los tiene.
const nights = history?.nights ?? [];
const lastNight = nights.findLast((night) => Object.keys(night.tests).length);
const withoutProject = (name) => name.replace(/ \[[^\]]*\]$/, '');
/** Resultados de esa noche por test, sin separar por navegador. */
const nightByTest = Map.groupBy(Object.entries(lastNight?.tests ?? {}), ([name]) => withoutProject(name));
/** En sus navegadores de ahora o, si anoche no se ejecuto en ninguno de ellos, en los de entonces. */
const lastStates = (keys) => {
  const now = keys.map((key) => lastNight?.tests[key]?.s).filter(Boolean);
  if (now.length) return now;
  return [...new Set(keys.map(withoutProject))].flatMap((name) =>
    (nightByTest.get(name) ?? []).map(([, result]) => result.s),
  );
};
const inHistory = (site) => (name) => name.startsWith(`${site}/`);
const nightly = (site) =>
  !lastNight
    ? 'NO VERIFICADO'
    : readSiteEnv(site).CI_AUTO === 'false'
      ? 'no: solo a mano'
      : Object.keys(lastNight.tests).some(inHistory(site))
        ? 'si'
        : '**no**';

const output = [
  '# Estado de la calidad',
  '',
  `- Commit: ${commit ? code(commit) : 'NO VERIFICADO'}${changes === undefined ? ' (cambios pendientes: NO VERIFICADO)' : changes ? ' con cambios sin confirmar' : ', sin cambios pendientes'}`,
  `- Sitios: ${sites.join(', ')}`,
  `- Fecha: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
];
const section = (title, ...lines) => output.push('', `## ${title}`, '', ...lines);

section(
  'Tests por sitio',
  ...table(
    ['Sitio', 'Tests', 'Ejecuciones', ...TAGS, 'Fallos simulados', 'De noche'],
    sites.map((site) => {
      if (unlisted.includes(site))
        return [site, 'NO VERIFICADO: no se pudieron listar', ...TAGS.map(() => ''), '', '', ''];
      const own = of(site);
      const files = [...new Set(own.map((test) => test.file))];
      return [
        site,
        own.length,
        own.reduce((total, test) => total + test.projects.length, 0),
        ...TAGS.map((tag) => own.filter((test) => test.tags.includes(tag)).length),
        // No llevan etiqueta propia. Accesibilidad y aspecto usan lo mismo para fijar datos, no para fallar.
        own.filter(
          (test) =>
            !test.tags.some((tag) => tag === '@a11y' || tag === '@visual') &&
            files
              .filter((file) => /from '@core\/faults'/.test(fs.readFileSync(file, 'utf-8')))
              .includes(test.file),
        ).length,
        nightly(site),
      ];
    }),
  ),
  '',
  'Ejecuciones cuenta cada test una vez por navegador. "Fallos simulados" son los tests de los archivos que usan `@core/faults`, sin contar accesibilidad ni aspecto.',
);

const classes = usage.filter((item) => sites.includes(item.site));
const withoutSpec = classes.filter((item) => !item.isAbstract && !item.specs.length);
const unreadable = classes.filter((item) => item.unreadable);
const unusedActions = classes
  .filter((item) => !item.unreadable)
  .flatMap((item) => item.unused.map((action) => ({ ...item, action })));
section(
  'Codigo que ningun test usa',
  ...withoutSpec.map(
    ({ name, file, prepares }) =>
      `- ${code(name)} (${file}): ${prepares ? 'solo se usa para preparar tests' : 'no lo usa nadie'}`,
  ),
  ...unusedActions.map(
    ({ name, file, action }) =>
      `- ${code(`${name}.${action.name}()`)} (${file.replace(/\d+$/, action.line)})`,
  ),
  ...unreadable.map(
    ({ name, file }) =>
      `- ${code(name)} (${file}): NO VERIFICADO, se accede a sus acciones con una clave que cambia al ejecutar`,
  ),
  ...(withoutSpec.length + unusedActions.length + unreadable.length
    ? []
    : ['Nada: todas las paginas y acciones se usan.']),
  '',
  'Que una accion se use no demuestra que el test compruebe su resultado. Lo que aun no tiene Page Object no aparece aqui.',
);

const disabled = tests.filter((test) => test.disabled);
if (disabled.length) {
  section(
    'Tests desactivados',
    ...disabled.map(({ title, file, line, disabled: type }) => `- ${type}: ${code(title)} (${file}:${line})`),
  );
}

const known = defects.filter(({ site }) => sites.includes(site));
const dates = await Promise.all(known.map(({ file, line }) => lineDate(file, line)));
section(
  'Defectos conocidos',
  ...(known.length
    ? table(
        ['Sitio', 'Defecto', 'Donde', 'Desde', 'Ultima noche'],
        known.map(({ site, file, line, reason, test: owner }, i) => {
          // Por la linea del test y no por el titulo: con variables, un titulo podria ser el de otro.
          const keys = owner
            ? of(site)
                .filter((test) => test.file === file && test.line === owner.line)
                .filter((test) => !owner.title || test.title === owner.title)
                .flatMap((test) => test.keys)
            : [];
          const states = lastStates(keys);
          const last = !lastNight
            ? 'NO VERIFICADO'
            : !keys.length
              ? 'sin identificar'
              : !states.length
                ? nightly(site).startsWith('no:')
                  ? 'solo a mano'
                  : 'no se ejecuto'
                : states.every((s) => s === 'expected')
                  ? 'sigue abierto'
                  : '**su test cambio de resultado**';
          return [site, code(reason), `${file}:${line}`, dates[i], last];
        }),
      )
    : ['Ninguno.']),
  '',
  'Solo los que declara un test con `knownDefect` o con los problemas conocidos de `expectAccessible`. Una fila es una declaracion: puede cubrir varios elementos o casos. "Desde" es la fecha en que se escribio la linea.',
);

if (history === undefined) {
  section(
    'Historial nocturno',
    `**NO VERIFICADO:** ${options.offline ? 'consulta desactivada con --offline' : 'no se pudo leer de GitHub. Comprueba la conexion y `gh auth status`'}.`,
  );
} else if (!nights.length) {
  section('Historial nocturno', 'Todavia no hay ninguna noche guardada.');
} else {
  const hours = (Date.now() - Date.parse(nights.at(-1).date)) / 3_600_000;
  const current = new Set(tests.flatMap((test) => test.keys));
  // Solo de los sitios que se listaron: si no, todos sus tests parecerian eliminados.
  const listed = sites.filter((site) => !unlisted.includes(site));
  const previous = Object.keys(lastNight?.tests ?? {}).filter((name) =>
    listed.some((s) => inHistory(s)(name)),
  );
  // Un test puede seguir y no ejecutarse en un navegador: por ejemplo, el movil puede ejecutar solo @smoke.
  const existing = new Set([...current].map(withoutProject));
  const missing = previous.filter((name) => !current.has(name));
  const gone = missing.filter((name) => !existing.has(withoutProject(name)));
  const fewerProjects = missing.filter((name) => existing.has(withoutProject(name)));
  const never = tests.filter(
    (test) => !test.disabled && nightly(test.site) === 'si' && !lastStates(test.keys).length,
  );
  section(
    'Historial nocturno',
    `- Noches guardadas: ${nights.length}. La ultima, hace ${Math.round(hours)} h, con el commit ${code(nights.at(-1).commit || 'desconocido')}.`,
    ...(hours > STALE_HOURS
      ? [`- **Lleva mas de ${STALE_HOURS} h sin ejecutarse:** GitHub puede haber pausado la programacion.`]
      : []),
    ...(lastNight !== nights.at(-1)
      ? [
          `- **La ultima noche no dejo resultados.** ${lastNight ? `Este informe usa la del ${lastNight.date.slice(0, 10)}` : 'Las demas guardadas tampoco'}.`,
        ]
      : []),
    ...(nights.length < 8
      ? [
          '- Con menos de 8 noches no se puede saber si un test es mas lento, y hay poca base para los inestables.',
        ]
      : []),
    ...(never.length
      ? [
          '',
          `Tests sin resultado la ultima noche (${never.length}). Pueden ser nuevos, renombrados, movidos a otro archivo u omitidos, o de un job que fallo; el CI de main pudo ejecutarlos:`,
          '',
        ]
      : []),
    ...never.map((test) => `- ${code(test.title)} (${test.file}:${test.line})`),
    ...(gone.length
      ? [
          '',
          `Se ejecutaron la ultima noche y ya no estan con ese nombre (${gone.length}): eliminados, renombrados o movidos a otro archivo:`,
          '',
        ]
      : []),
    ...gone.map((name) => `- ${code(name)}`),
    ...(fewerProjects.length
      ? ['', `Siguen existiendo, pero ya no se ejecutan en ese navegador (${fewerProjects.length}):`, '']
      : []),
    ...fewerProjects.map((name) => `- ${code(name)}`),
    '',
    'Informe de esa noche, con todos los sitios:',
    '',
    ...history.report
      .replace(/^## .*$/m, '')
      .trim()
      .split('\n'),
  );
}

section(
  'GitHub',
  ci === undefined
    ? '- CI de `main`: NO VERIFICADO'
    : ci === null
      ? '- CI de `main`: sin ejecuciones'
      : `- CI de \`main\`: ${ci.status === 'completed' ? ci.conclusion : 'en curso'}, commit ${code(ci.headSha.slice(0, 7))}, ${ci.url}`,
  ...(issues === undefined
    ? ['- Incidencia nocturna: NO VERIFICADO']
    : issues.length
      ? issues.map(
          (i) =>
            `- Incidencia nocturna abierta desde ${i.createdAt.slice(0, 10)}: ${code(i.title)}, ${i.url}`,
        )
      : ['- Incidencia nocturna: ninguna abierta']),
  ...sites
    .filter((site) => readSiteEnv(site).CI_AUTO === 'false')
    .map((site) => {
      if (manual === undefined) return `- ${site}, a mano: NO VERIFICADO`;
      const own = manual
        .map((r) => ({ ...r, jobs: r.jobs.filter(({ name }) => name.startsWith(`${site} (`)) }))
        .filter((r) => r.jobs.length);
      if (!own.length) return `- ${site}, a mano: sin ejecuciones entre las ultimas consultadas`;
      const results = own.map(({ url, createdAt, jobs }) => {
        const state = [...new Set(jobs.map((job) => job.conclusion || 'sin resultado'))].join(' y ');
        return `${state} (${createdAt.slice(0, 10)}, ${url})`;
      });
      return `- ${site}, a mano, de la mas reciente a la mas antigua: ${results.join('; ')}. Alguna pudo llevar filtro.`;
    }),
);

console.log(output.join('\n'));
if (unlisted.length) {
  fail(
    `\nNo se pudieron listar los tests de: ${unlisted.join(', ')}. Prueba: SITE=${unlisted[0]} npm run test:list`,
  );
}
