#!/usr/bin/env node
// Revision tecnica de un PR. Uso: npm run flow:pr -- <numero> [--run]
//                                 npm run flow:pr -- --head <rama o commit> [--base <rama o commit>] [--run]
// Sin --run no ejecuta nada del PR: lo lee en una copia y lo comprueba con las reglas de la rama base.
// --run ejecuta su codigo en este equipo: solo si se confia en el autor.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { FORBIDDEN } from './patterns.mjs';
import { folderOf } from './project-of.mjs';

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const number = /^\d+$/.test(args[0] ?? '') ? args[0] : undefined;
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
if (!number && !option('--head'))
  fail('Uso: npm run flow:pr -- <numero> | --head <rama> [--base <rama>] [--run]');

const git = (command, options = {}) =>
  execFileSync('git', ['-c', 'core.quotePath=false', ...command], {
    encoding: 'utf-8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  });
const commit = (ref) => {
  try {
    return git(['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]).trim();
  } catch {
    return fail(`No existe ${ref}`);
  }
};

// Datos de GitHub: sin ellos la revision sigue, pero no puede hablar del CI.
let pr;
if (number) {
  try {
    pr = JSON.parse(
      execFileSync(
        'gh',
        ['pr', 'view', number, '--json', 'title,url,baseRefName,headRefOid,author,statusCheckRollup'],
        { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] },
      ),
    );
  } catch {
    console.log(
      'AVISO: no se pudo consultar GitHub con gh. La rama base se supone main y el CI queda sin verificar.',
    );
  }
}
const fetched = (ref) => {
  try {
    git(['fetch', '--quiet', '--no-tags', 'origin', ref]);
  } catch (error) {
    fail(`No se pudo descargar ${ref} de origin: ${String(error.stderr).trim()}`);
  }
  return commit('FETCH_HEAD');
};
const base = number
  ? fetched(`refs/heads/${pr?.baseRefName ?? 'main'}`)
  : commit(option('--base') ?? 'origin/main');
const head = number ? fetched(`refs/pull/${number}/head`) : commit(option('--head'));
if (pr && pr.headRefOid !== head) fail('El PR cambio mientras se descargaba. Repite el comando.');
const start = git(['merge-base', base, head]).trim();

/** Nombres escritos por el autor del PR: en una linea y sin nada que altere el informe o la terminal. */
const show = (value) =>
  `\`${String(value)
    .replace(/[\p{C}\p{Zl}\p{Zp}`]/gu, '?')
    .slice(0, 200)}\``;

const blocking = [];
const confirm = [];
const notes = [];
const levels = { Estatico: 'PASS', CI: 'NO VERIFICADO', 'Ejecucion local': 'NO VERIFICADO' };

const changes = git(['diff', '--raw', '-z', '--no-renames', '--no-abbrev', start, head])
  .split('\0')
  .reduce((list, part, i, parts) => {
    if (i % 2 === 0 && part) {
      const [, mode, , , status] = part.split(' ');
      list.push({ file: parts[i + 1], mode, status });
    }
    return list;
  }, []);
if (!changes.length) fail('No hay cambios respecto a la rama base.');

const BINARY = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|pdf|zip)$/i;
/** Lineas agregadas y eliminadas de un archivo de texto. */
function lines(file) {
  const added = [];
  const removed = [];
  if (BINARY.test(file)) return { added, removed };
  let at = 0;
  let inside = false;
  for (const line of git([
    'diff',
    '-U0',
    '--text',
    '--no-color',
    '--no-ext-diff',
    '--no-textconv',
    '--no-renames',
    start,
    head,
    '--',
    `:(literal)${file}`,
  ]).split('\n')) {
    const hunk = /^@@ -\S+ \+(\d+)/.exec(line);
    if (hunk) {
      at = Number(hunk[1]);
      inside = true;
    } else if (inside && line.startsWith('+')) added.push([at++, line.slice(1)]);
    else if (inside && line.startsWith('-')) removed.push(line.slice(1));
  }
  return { added, removed };
}

// --- Lo que se ve en el propio cambio ---
const PRIVATE =
  /(^|\/)(\.env(\.(?!example$)[^/]*)?|\.auth|node_modules|recordings|plans|reports|test-results|playwright-report|blob-report|allure-results|allure-report|\.playwright-mcp)(\/|$)/i;
const SECRET =
  /-----BEGIN [A-Z ]*PRIVATE KEY|\bgh[pousr]_\w{30,}|\bgithub_pat_\w{30,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abprs]-[\w-]{10,}|\bsk-[\w-]{20,}|\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\./;
const NPMRC_SECRET = /_(authToken|password|auth)\s*=\s*[^$\s]/;
const MAYBE_SECRET = /(password|passwd|secret|token|api_?key)\w*['"]?\s*[:=]\s*(['"`])(?!\$\{)[^'"`]{6,}\2/i;
const ENV_SECRET = /^\s*\w*(PASSWORD|SECRET|TOKEN|API_?KEY)\w*=\S+/i;
/** Archivos que deciden que se exige. La revision usa los de la rama base. */
const RULES =
  /^(eslint\.config\.mjs|tsconfig\.json|\.prettierrc\.json|\.prettierignore|package\.json|scripts\/.*)$/;
const NEEDS_PERSON = [
  [RULES, 'reglas, controles o comandos'],
  [/(^|\/)(package(-lock)?\.json|npm-shrinkwrap\.json|\.npmrc)$/i, 'dependencias o de donde se descargan'],
  [/^\.github\//i, 'el CI: puede dejar de exigir algo o usar secretos'],
  [/^playwright(\.merge)?\.config\.ts$/, 'configuracion de Playwright'],
  [/(^|\/)(\.claude\/|AGENTS\.md$|\.mcp\.json$)/i, 'instrucciones o herramientas de los agentes'],
  [/^env\//, 'configuracion de un sitio'],
  [/^tests\/[^/]+\/capturas\//, 'captura de referencia: hay que mirar la imagen'],
  [/(^|\/)\.git(ignore|attributes|modules)$/i, 'lo que Git guarda o ignora'],
];

/** Lineas del codigo sin sus comentarios: explicar una regla no la incumple. Lo decide el analizador de TypeScript. */
function withoutComments(content) {
  const source = ts.createSourceFile('x.ts', content, ts.ScriptTarget.Latest, true);
  const comments = new Map();
  const visit = (node) => {
    // Solo antes de cada elemento: dentro de una plantilla de texto, `//` no es un comentario.
    for (const range of [
      ...(ts.getLeadingCommentRanges(content, node.pos) ?? []),
      ...(ts.getTrailingCommentRanges(content, node.pos) ?? []),
    ])
      if (range.end <= node.getStart()) comments.set(range.pos, range.end);
    node
      .getChildren()
      .filter((child) => !ts.isJSDoc(child))
      .forEach(visit);
  };
  visit(source);
  let text = content;
  for (const [from, to] of [...comments].sort((a, b) => b[0] - a[0]))
    text = text.slice(0, from) + text.slice(from, to).replace(/[^\n]/g, '') + text.slice(to);
  return text.split('\n');
}

const NPM = 'https://registry.npmjs.org';
/** Dependencias de un lockfile con un origen que no se puede aceptar (`bad`) o que hay que mirar (`doubt`). */
function lockProblems(content, version) {
  const bad = [];
  const doubt = [];
  try {
    const lock = JSON.parse(content);
    // Las versiones antiguas guardan los origenes en otro sitio, que npm tambien usaria.
    if (lock.lockfileVersion !== version || (version === 3 && 'dependencies' in lock))
      bad.push(`el formato no es el de la rama base (lockfileVersion ${version})`);
    if (!lock.packages['']) bad.push('no describe el proyecto');
    for (const [where, { resolved, link, name, inBundle }] of Object.entries(lock.packages)) {
      if (!where) continue;
      const wanted = where.split('node_modules/').at(-1);
      const real = name ?? wanted;
      const file = `${NPM}/${real}/-/${real.split('/').at(-1)}-`;
      if (inBundle && !resolved) doubt.push(`${wanted}: viene incluido dentro de otro paquete`);
      else if (link || !resolved) bad.push(`${wanted}: sin origen comprobable`);
      // Sin mas barras ni `%`: `zod/-/../../otro` descargaria otro paquete.
      else if (!resolved.startsWith(file) || !/^[\w.+-]+\.tgz$/.test(resolved.slice(file.length)))
        bad.push(`${wanted}: no se descarga de su pagina en el registro de npm`);
      else if (real !== wanted) doubt.push(`${wanted}: es un alias de ${real}`);
    }
  } catch {
    bad.push('no se puede leer');
  }
  return { bad, doubt };
}
const lockVersion = (() => {
  try {
    return JSON.parse(git(['show', `${base}:package-lock.json`])).lockfileVersion;
  } catch {
    return 3;
  }
})();

for (const { file, mode, status } of changes) {
  const name = show(file);
  if (/[\p{C}\p{Zl}\p{Zp}]/u.test(file)) blocking.push(`${name}: el nombre lleva caracteres de control`);
  if (mode === '120000' || mode === '160000') {
    blocking.push(`${name}: enlace simbolico o submodulo; puede apuntar fuera del proyecto`);
    continue;
  }
  if (status !== 'D' && PRIVATE.test(file))
    blocking.push(`${name}: archivo privado o generado que no se sube`);
  for (const [pattern, what] of NEEDS_PERSON) if (pattern.test(file)) confirm.push(`${name}: cambia ${what}`);
  if (status === 'D' && /\.(spec|setup)\.ts$/.test(file)) confirm.push(`${name}: elimina tests`);

  const { added, removed } = lines(file);
  const code = /^(src|tests)\/.*\.[cm]?[jt]sx?$/.test(file);
  if (added.some(([, line]) => line.includes('\0'))) {
    const isText =
      code || /(^|\/)[^.]*$|\.(json|md|css|html|ya?ml|env|txt|[cm]?[jt]s|sh|svg|npmrc)$/i.test(file);
    if (isText) blocking.push(`${name}: lleva bytes nulos, que ocultan el contenido a otras herramientas`);
    else confirm.push(`${name}: archivo binario; no se puede revisar su contenido`);
  }
  const clean = code && status !== 'D' ? withoutComments(git(['show', `${head}:${file}`])) : [];
  for (const [n, line] of added) {
    const at = `${name} linea ${n}`;
    // Nunca se muestra el valor.
    if (SECRET.test(line) || (/\.npmrc$/i.test(file) && NPMRC_SECRET.test(line)))
      blocking.push(`${at}: parece una credencial real`);
    else if (MAYBE_SECRET.test(line) || (/\.env/.test(file) && ENV_SECRET.test(line)))
      confirm.push(`${at}: posible credencial; comprueba que sea de una demo o de prueba`);
    if (code)
      for (const [pattern, reason] of FORBIDDEN)
        if (pattern.test(clean[n - 1] ?? line)) blocking.push(`${at}: ${reason}`);
    if (code && /\bknownDefect\(/.test(line))
      confirm.push(`${at}: acepta un defecto de la aplicacion como conocido`);
    if (/(^|\/)package\.json$/.test(file) && /"(pre|post)?(install|prepare)"\s*:/.test(line))
      blocking.push(`${at}: se ejecutaria solo al instalar`);
  }
  if (status !== 'D' && /(^|\/)(package-lock|npm-shrinkwrap)\.json$/i.test(file)) {
    const before = status === 'M' ? lockProblems(git(['show', `${start}:${file}`]), lockVersion) : {};
    const now = lockProblems(git(['show', `${head}:${file}`]), lockVersion);
    for (const problem of now.bad)
      if (!before.bad?.includes(problem)) blocking.push(`${name}: ${show(problem)}`);
    for (const problem of now.doubt)
      if (!before.doubt?.includes(problem)) confirm.push(`${name}: ${show(problem)}`);
  }
  const lost = code && status !== 'D' ? removed.filter((l) => /\bexpect\w*[(.]/.test(l)).length : 0;
  if (lost) confirm.push(`${name}: cambia o elimina ${lost} lineas con comprobaciones`);
}

// Lo que se borra antes de terminar el PR sigue en su historial.
for (const id of git(['rev-list', `${start}..${head}`])
  .split('\n')
  .filter(Boolean)) {
  const patch = git([
    'show',
    '--cc',
    '-U0',
    '--text',
    '--format=',
    '--no-color',
    '--no-ext-diff',
    '--no-textconv',
    id,
  ]);
  if (patch.split('\n').some((line) => line.startsWith('+') && SECRET.test(line)))
    blocking.push(`commit ${id.slice(0, 7)}: su historial contiene lo que parece una credencial real`);
}

// --- Copia del PR, con las reglas de la rama base ---
const run = (command, commandArgs, cwd, env) =>
  new Promise((resolve) => {
    const child = spawn(command, commandArgs, { cwd, env, shell: process.platform === 'win32' });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', () => resolve({ ok: false, output: '' }));
    child.on('close', (code) => resolve({ ok: code === 0, output: output.trim() }));
  });
/**
 * De la salida de cada herramienta solo se copia donde esta el problema y que regla incumple.
 * Sus mensajes citan el codigo, que puede llevar una credencial o instrucciones para quien lea el informe.
 */
const block = (title, found) => {
  const places = [...new Set(found)];
  if (!places.length) places.push('no se pudo completar la comprobacion');
  blocking.push(
    `${title}\n${places
      .slice(0, 25)
      .map((p) => `  - ${p}`)
      .join('\n')}${places.length > 25 ? `\n  - y ${places.length - 25} mas` : ''}`,
  );
};
const typeErrors = (output) =>
  [...output.matchAll(/^(.+?)\((\d+),\d+\): error (TS\d+):/gm)].map(
    ([, file, line, code]) => `${show(file)} linea ${line}: ${code}`,
  );
const lintErrors = (output, copy) => {
  try {
    return JSON.parse(output).flatMap(({ filePath, messages }) =>
      messages
        .filter(({ severity }) => severity === 2)
        .map(
          ({ line, ruleId }) =>
            `${show(path.relative(fs.realpathSync(copy), filePath))} linea ${line}: ${ruleId ?? 'no se puede leer el codigo'}`,
        ),
    );
  } catch {
    return [];
  }
};
const repeated = (output) =>
  [...output.matchAll(/^(.+?):(\d+) ([\w.()]+) repite ([\w.()]+):/gm)].map(
    ([, file, line, own, other]) => `${show(file)} linea ${line}: ${own} repite ${other}`,
  );
const unformatted = (output, files) =>
  files
    .filter((f) => output.split('\n').some((line) => line === f || line.startsWith(`[error] ${f}:`)))
    .map(show);
const failedTests = (output) =>
  [...output.matchAll(/^ +\d+\) .*?› (.+?):(\d+):\d+ ›/gm)].map(
    ([, file, line]) => `${show(file)} linea ${line}`,
  );

const hasLinks = git(['ls-tree', '-r', '-z', head])
  .split('\0')
  .some((l) => /^(120000|160000) /.test(l));
if (hasLinks) {
  levels.Estatico = 'BLOQUEADO';
  notes.push(
    'Con enlaces simbolicos no se copia el PR: escribir a traves de ellos podria salir de la copia.',
  );
} else {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-pr-'));
  const copy = path.join(work, 'copia');
  try {
    /** `checkout-index` en lugar de `archive`: un .gitattributes del PR podria esconder archivos a `archive`. */
    const extract = (from, files) => {
      const env = { ...process.env, GIT_INDEX_FILE: path.join(work, `indice-${from}`) };
      git(['read-tree', from], { env });
      git(['checkout-index', '-f', `--prefix=${copy}/`, ...(files ? ['--', ...files] : ['-a'])], { env });
    };
    fs.mkdirSync(copy);
    extract(head);
    fs.rmSync(path.join(copy, 'node_modules'), { recursive: true, force: true });
    const rules = git(['ls-tree', '-r', '--name-only', '-z', base])
      .split('\0')
      .filter((f) => RULES.test(f));
    fs.rmSync(path.join(copy, 'scripts'), { recursive: true, force: true });
    extract(base, rules);
    fs.symlinkSync(path.resolve('node_modules'), path.join(copy, 'node_modules'), 'junction');

    const env = Object.fromEntries(
      ['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'TMPDIR', 'TEMP', 'PLAYWRIGHT_BROWSERS_PATH']
        .filter((key) => process.env[key])
        .map((key) => [key, process.env[key]]),
    );
    const text = changes
      .filter(({ file, status }) => status !== 'D' && /^(src|tests)\/.*\.(ts|json|css)$/.test(file))
      .map(({ file }) => file);
    const [types, lint, duplicates, format] = await Promise.all([
      run('tsc', ['--noEmit'], copy, env),
      run('eslint', ['--config', 'eslint.config.mjs', '--format', 'json', 'src', 'tests'], copy, env),
      run('node', ['scripts/flow/plan.mjs', '--check'], copy, env),
      text.length
        ? run(
            'prettier',
            [
              '--config',
              '.prettierrc.json',
              '--no-editorconfig',
              '--ignore-path',
              '.prettierignore',
              '--list-different',
              ...text,
            ],
            copy,
            env,
          )
        : { ok: true },
    ]);
    if (!types.ok) block('Tipos', typeErrors(types.output));
    if (!lint.ok) block('Lint y arquitectura', lintErrors(lint.output, copy));
    if (!duplicates.ok) block('Localizadores duplicados', repeated(duplicates.output));
    if (!format.ok) block('Formato', unformatted(format.output, text));

    if (args.includes('--run')) {
      const shared = changes.some(({ file }) => /^(src\/(core|utils)\/|playwright\.config\.ts$)/.test(file));
      const touched = changes
        .map(({ file }) => /^(?:src\/sites|tests)\/([^/]+)\//.exec(file)?.[1])
        .filter(Boolean);
      const testDir = path.join(copy, 'tests');
      const sites = (shared ? fs.readdirSync(testDir) : [...new Set(touched)]).filter((s) =>
        fs.existsSync(path.join(testDir, s)),
      );
      let executed = 0;
      let failed = 0;
      for (const site of sites) {
        const own = changes
          .filter(
            ({ file, status }) =>
              status !== 'D' && file.startsWith(`tests/${site}/`) && file.endsWith('.spec.ts'),
          )
          .map(({ file }) => file);
        const onlySpecs =
          !shared && changes.every(({ file }) => !file.startsWith(`src/sites/${site}/`)) && own.length > 0;
        const siteFile = path.join(copy, `env/${site}.env`);
        const isShared =
          fs.existsSync(siteFile) && /^CI_AUTO=false/m.test(fs.readFileSync(siteFile, 'utf-8'));
        const files = onlySpecs || isShared ? own : [];
        if (isShared && !own.length) {
          notes.push(
            `${show(site)}: es una demo compartida (CI_AUTO=false) y el PR no trae specs suyos. No se ejecuto.`,
          );
          continue;
        }
        const specs = files.length
          ? files
          : fs
              .readdirSync(path.join(testDir, site), { recursive: true })
              .filter((f) => f.endsWith('.spec.ts'))
              .map((f) => `tests/${site}/${f.split(path.sep).join('/')}`);
        const found = new Set(specs.map((f) => folderOf(f) ?? 'chromium'));
        if (found.delete('native'))
          notes.push(`${show(site)}: las pruebas de app nativa necesitan un dispositivo. No se ejecutaron.`);
        const projects = [...found];
        if (!projects.length) continue;
        // El rendimiento, solo: otros tests a la vez falsearian los tiempos.
        const groups = [
          projects.filter((p) => p !== 'performance'),
          projects.filter((p) => p === 'performance'),
        ];
        const result = { ok: true, output: '' };
        for (const group of groups.filter(({ length }) => length)) {
          const { ok, output } = await run(
            'playwright',
            ['test', ...files, ...group.map((p) => `--project=${p}`), '--retries=0', '--reporter=line'],
            copy,
            { ...env, SITE: site, FORCE_COLOR: '0', PERFORMANCE: String(group[0] === 'performance') },
          );
          result.ok &&= ok;
          result.output += `${output}\n`;
        }
        const summary = result.output
          .match(/^ +\d+ (passed|failed|flaky|skipped).*$/gm)
          ?.map((l) => l.trim())
          .join(', ');
        notes.push(`${show(site)} (${projects.join(', ')}): ${summary ?? 'no llego a ejecutar tests'}`);
        executed += 1;
        if (!result.ok) {
          failed += 1;
          block(`Tests de ${show(site)}`, failedTests(result.output));
        }
      }
      if (executed) levels['Ejecucion local'] = failed ? 'NO CONFORME' : 'PASS';
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
if (levels.Estatico === 'PASS' && blocking.some((b) => !b.startsWith('Tests de ')))
  levels.Estatico = 'NO CONFORME';

if (pr) {
  // Solo cuenta el CI de este repositorio: otro servicio en verde no ha ejecutado los tests.
  const workflows = git(['ls-tree', '-r', '--name-only', '-z', base, '.github/workflows/'])
    .split('\0')
    .filter(Boolean)
    .map((f) => /^name:\s*(.+?)\s*$/m.exec(git(['show', `${base}:${f}`]))?.[1]);
  const checks = pr.statusCheckRollup ?? [];
  const state = (c) => c.conclusion || c.state || c.status;
  const bad = checks.filter((c) => /FAIL|ERROR|CANCEL|TIMED_OUT|ACTION_REQUIRED/.test(state(c)));
  if (bad.length) {
    levels.CI = 'NO CONFORME';
    blocking.push(`CI en rojo: ${bad.map((c) => show(c.name ?? c.context)).join(', ')}`);
  } else if (
    checks.some((c) => workflows.includes(c.workflowName) && /SUCCESS/.test(state(c))) &&
    checks.every((c) => /SUCCESS|SKIPPED|NEUTRAL/.test(state(c)))
  )
    levels.CI = 'PASS';
  else if (checks.some((c) => !/SUCCESS|SKIPPED|NEUTRAL/.test(state(c)))) levels.CI = 'EN CURSO';
}
if (changes.some(({ file }) => file.startsWith('.github/')) && levels.CI === 'PASS')
  notes.push('El PR cambia el CI, asi que su resultado en verde no basta como prueba.');
if (changes.some(({ file }) => RULES.test(file)))
  notes.push(
    'El PR cambia reglas o dependencias. Se comprobo con las de la rama base: un fallo puede deberse a eso.',
  );
if (git(['rev-list', '--count', `${start}..${base}`]).trim() !== '0')
  notes.push('La rama base avanzo desde que se creo el PR: puede hacer falta actualizarlo.');

const verdict = blocking.length
  ? 'NO CONFORME'
  : levels.Estatico !== 'PASS'
    ? 'BLOQUEADO'
    : confirm.length
      ? 'CONFIRMAR'
      : 'PASS';
// Sin CI ni ejecucion nadie ha visto pasar los tests: el resultado lo dice.
const executedOk = levels.CI === 'PASS' || levels['Ejecucion local'] === 'PASS';
const outcome = blocking.length || executedOk ? verdict : `${verdict} (solo estatico: tests sin ejecutar)`;
const list = (items, none) => (items.length ? [...new Set(items)].map((i) => `- ${i}`).join('\n') : none);
const report = `# Revision tecnica: ${number ? `PR ${number}` : show(option('--head'))}

- Resultado: **${outcome}**
- Commit revisado: \`${head}\`
- Base: \`${base}\`
${pr ? `- Titulo: ${show(pr.title)}\n- Autor: ${show(pr.author?.login)}\n- ${pr.url}\n` : ''}- Cambios: ${changes.length} archivos

| Nivel | Resultado |
|---|---|
${Object.entries(levels)
  .map(([name, value]) => `| ${name} | ${value} |`)
  .join('\n')}

## Bloqueante

${list(blocking, 'Nada.')}

## Lo decide una persona

${list(confirm, 'Nada.')}

## Notas

${list(notes, 'Ninguna.')}

## Archivos

${changes.map(({ file, status }) => `- ${status} ${show(file)}`).join('\n')}
`;
const target = path.join('reports', 'pr', `${number ?? 'local'}-${head.slice(0, 7)}.md`);
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, report);
console.log(`${report}\nInforme: ${target}\nRESULTADO: ${outcome}`);
process.exit(['NO CONFORME', 'BLOQUEADO'].includes(verdict) ? 1 : 0);
