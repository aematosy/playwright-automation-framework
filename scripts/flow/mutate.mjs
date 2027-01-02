#!/usr/bin/env node
// Demuestra que los tests detectan errores: quita una accion cada vez y espera que el test falle.
// Uso: SITE=<sitio> npm run flow:mutate -- <archivo.spec.ts> [-g <texto del titulo, como esta en el codigo>]
// Trabaja en una copia desechable. Repite las acciones contra el sitio real: no lo uses si compran o envian algo.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { readSiteEnv } from '../site-env.mjs';
import { copyProject } from './project-copy.mjs';
import { projectOf } from './project-of.mjs';

const args = process.argv.slice(2);
const grepAt = args.indexOf('-g');
const grep = grepAt >= 0 ? args.splice(grepAt, 2)[1] : '';
const own = fs.existsSync('.env') ? readSiteEnv('', '', ['.env']) : {};
const site = process.env.SITE || own.SITE;
const spec = args[0] && path.relative('.', args[0]).split(path.sep).join('/');
const valid = site && spec && args.length === 1 && fs.existsSync(spec) && spec.startsWith(`tests/${site}/`);
if (!valid || (grepAt >= 0 && !grep)) {
  console.error('Uso: SITE=<sitio> npm run flow:mutate -- tests/<sitio>/<archivo>.spec.ts [-g <titulo>]');
  process.exit(1);
}

const target = projectOf(spec);
if (target.reason) {
  console.log(`NO VERIFICADO: ${target.reason}`);
  process.exit(1);
}

/** Comprobaciones y esperas de carga: quitarlas no dice nada sobre si el test detecta errores. */
const CHECK = /^(expect|waitUntil|parseBody|annotate)/;
/** Agrupan acciones, que se quitan una a una. */
const GROUP = /^(test|knownDefect)\b/;

const source = fs.readFileSync(spec, 'utf-8');
const file = ts.createSourceFile(spec, source, ts.ScriptTarget.Latest, true);
const lineOf = (node) => file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
const isFunction = (node) => node && (ts.isArrowFunction(node) || ts.isFunctionExpression(node));

/** `test('titulo', …, async () => {…})` y sus variantes, sin test.describe, los hooks ni test.step. */
function testCall(node) {
  if (!ts.isCallExpression(node) || !/^test(\.(only|fail))?$/.test(node.expression.getText()))
    return undefined;
  const [name] = node.arguments;
  const body = node.arguments.at(-1);
  if (!isFunction(body)) return undefined;
  return { title: ts.isStringLiteralLike(name) ? name.text : name.getText(), body, callee: node.expression };
}

/** Nombre de la llamada si puede ser una accion: ni comprueba ni agrupa otras. */
function actionName(call) {
  if (!ts.isCallExpression(call)) return undefined;
  const { expression } = call;
  if (!ts.isPropertyAccessExpression(expression) && !ts.isIdentifier(expression)) return undefined;
  const text = expression.getText().replace(/\s+/g, ' ');
  const last = ts.isIdentifier(expression) ? text : expression.name.text;
  return /^expect\b/.test(text) || GROUP.test(text) || CHECK.test(last) ? undefined : text;
}

const tests = [];
const mutants = [];
const hooks = [];
/** Acciones cuyo resultado usa el test: no se pueden quitar sin romper el codigo. */
const notRemovable = [];

function collect(body, title, callees) {
  const walk = (node) => {
    if (ts.isExpressionStatement(node)) {
      const call = ts.isAwaitExpression(node.expression) ? node.expression.expression : node.expression;
      const action = actionName(call);
      if (action) mutants.push({ title, callees, action, line: lineOf(node), node });
      // Dentro puede haber otras, como en `Promise.all([…])` o una funcion que recibe acciones.
      return ts.forEachChild(call, walk);
    }
    if (ts.isAwaitExpression(node)) {
      const action = actionName(node.expression);
      if (action) notRemovable.push({ title, action, line: lineOf(node) });
    }
    // `test.step('…', () => pagina.accion())`: sin sentencia que quitar.
    if (ts.isArrowFunction(node) && /^test\.step\(/.test(node.parent.getText())) {
      const action = actionName(node.body);
      if (action) notRemovable.push({ title, action, line: lineOf(node) });
    }
    return ts.forEachChild(node, walk);
  };
  ts.forEachChild(body, walk);
}

const visit = (node) => {
  const found = testCall(node);
  if (found) {
    if (!found.title.includes(grep)) return undefined;
    tests.push(found);
    return collect(found.body, found.title, [found.callee]);
  }
  if (ts.isCallExpression(node) && /^test\.before(Each|All)$/.test(node.expression.getText())) {
    hooks.push(node);
    return undefined;
  }
  return ts.forEachChild(node, visit);
};
visit(file);
for (const hook of hooks) {
  // Solo importa a los tests elegidos de su mismo bloque.
  const block = hook.parent.parent;
  const affected = tests.map((t) => t.callee).filter((c) => c.pos >= block.pos && c.end <= block.end);
  const body = hook.arguments.at(-1);
  if (affected.length && isFunction(body)) collect(body, `(${hook.expression.getText()})`, affected);
}

const unverified = (reason) => {
  console.log(`${reason}\nRESULTADO: NO VERIFICADO`);
  process.exit(1);
};
if (!tests.length) unverified(`Ningun test de ${spec} contiene "${grep}" en su titulo`);
const showNotRemovable = () => {
  if (!notRemovable.length) return;
  console.log(
    '\nNo se pueden quitar, porque su resultado se usa o no son una sentencia suelta. Compruebalas a mano si son acciones:',
  );
  for (const { title, action, line } of notRemovable) console.log(`  ${spec}:${line}  ${action}()  ${title}`);
};
if (!mutants.length) {
  showNotRemovable();
  unverified('\nNinguna accion se puede quitar');
}

/** El archivo con `.only` en los tests indicados y, si hay, sin una sentencia. */
function variant(callees, removed) {
  const edits = callees
    .filter((callee) => !callee.getText().endsWith('.only'))
    .map((callee) => ({ start: callee.getEnd(), end: callee.getEnd(), text: '.only' }));
  // `;` y no nada: conserva la sintaxis en un `if` o un `for` de una sola linea.
  if (removed) edits.push({ start: removed.getStart(), end: removed.getEnd(), text: ';' });
  return edits
    .sort((a, b) => b.start - a.start)
    .reduce((code, { start, end, text }) => code.slice(0, start) + text + code.slice(end), source);
}

const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-sandbox-'));
// No sigue el enlace a node_modules.
const clean = () => fs.rmSync(copy, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
const windows = process.platform === 'win32';
let child;
let stopping = false;
// La copia incluye .env y la sesion: se borra tambien si se interrumpe. Por eso va antes de copiar.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  // Con Ctrl-C llegan dos senales, la de la terminal y la que reenvia npm: la segunda no debe cortar la limpieza.
  process.on(signal, () => {
    if (stopping) return undefined;
    stopping = true;
    const finish = () => {
      clean();
      process.exit(1);
    };
    if (!child || child.exitCode !== null || child.signalCode) return finish();
    child.once('exit', finish);
    // Playwright solo cierra sus procesos con SIGINT; con otra senal seguirian escribiendo en la copia.
    child.kill('SIGINT');
    return setTimeout(() => (windows ? child.kill() : process.kill(-child.pid, 'SIGKILL')), 10_000);
  });
}

let report;
let output = '';
try {
  copyProject(copy);
  // Junto al original, para que los imports relativos sigan valiendo.
  const write = (name, code) =>
    fs.writeFileSync(path.join(copy, spec.replace(/\.spec\.ts$/, `.${name}.spec.ts`)), code);
  write('mutbase', variant(tests.map((t) => t.callee)));
  mutants.forEach(({ callees, node }, i) => write(`mut${i}`, variant(callees, node)));
  child = spawn(
    process.execPath,
    [
      path.join('node_modules', '@playwright', 'test', 'cli.js'),
      'test',
      '\\.mut(base|\\d+)\\.spec\\.ts$',
      `--project=${target.project}`,
      '--retries=0',
      '--reporter=json',
      '--trace=off',
    ],
    {
      cwd: copy,
      // En su propio grupo, Ctrl-C no le llega dos veces. En Windows abriria otra ventana.
      detached: !windows,
      // Un fallo es lo esperado: con la espera normal, cada accion quitada costaria mucho mas.
      env: {
        ...process.env,
        ...target.env,
        SITE: site,
        CI: '',
        EXPECT_TIMEOUT: process.env.EXPECT_TIMEOUT || '3000',
      },
    },
  );
  child.stdout.on('data', (data) => (output += data));
  child.stderr.on('data', (data) => process.stderr.write(data));
  await new Promise((resolve, reject) => child.on('close', resolve).on('error', reject));
  report = JSON.parse(output.slice(output.indexOf('{')));
} catch (error) {
  console.error(`No se pudo ejecutar: ${error.message}\n${output.slice(-2000)}`);
} finally {
  clean();
}
if (!report) process.exit(1);

const outcomes = new Map();
const read = (suite) => {
  for (const { file: name, title, tests: runs } of suite.specs ?? []) {
    const id = /\.mut(base|\d+)\.spec\.ts$/.exec(name)?.[1];
    if (id) outcomes.set(id, [...(outcomes.get(id) ?? []), ...runs.map((run) => ({ ...run, title }))]);
  }
  suite.suites?.forEach(read);
};
report.suites.forEach(read);
const ran = (run) => run.status === 'expected' || run.status === 'unexpected';

// Un test que ya falla sin tocarlo lo "detectaria" todo.
const base = outcomes.get('base') ?? [];
const broken = base.filter((run) => run.status === 'unexpected').map((run) => run.title);
if (broken.length) unverified(`Ya fallan sin quitar nada:\n- ${broken.join('\n- ')}`);
if (!base.some(ran)) {
  const errors = (report.errors ?? []).map((e) => e.message.split('\n')[0]);
  unverified(`El archivo no llego a ejecutarse\n${errors.join('\n')}`);
}

const rows = mutants.map((mutant, i) => {
  const runs = (outcomes.get(String(i)) ?? []).filter(ran);
  // Un test parametrizado o un hook afectan a varios: basta con que uno lo note.
  const noticed = runs.some((run) => run.status === 'unexpected');
  return { ...mutant, result: !runs.length ? 'NO EJECUTADO' : noticed ? 'DETECTADO' : 'NO DETECTADO' };
});
for (const title of new Set(rows.map((r) => r.title))) {
  console.log(`\n${title}`);
  for (const r of rows.filter((row) => row.title === title)) {
    console.log(`  ${r.result.padEnd(13)} ${spec}:${r.line}  sin ${r.action}()`);
  }
}
const without = tests.filter((t) => ![...mutants, ...notRemovable].some((m) => m.title === t.title));
if (without.length) console.log(`\nSolo comprueban, sin acciones: ${without.map((t) => t.title).join('; ')}`);
showNotRemovable();

const count = (result) => rows.filter((r) => r.result === result).length;
console.log(`\nAcciones quitadas: ${rows.length}. Detectadas: ${count('DETECTADO')}.`);
if (count('NO EJECUTADO')) unverified('Algun test no llego a ejecutarse');
if (count('NO DETECTADO')) {
  console.log('Un test que pasa sin una accion no demuestra que esa accion funcione: revisa cada caso.');
  console.log('RESULTADO: REVISAR');
  process.exit(1);
}
console.log(
  notRemovable.length ? 'RESULTADO: PARCIAL. Faltan las que no se pueden quitar' : 'RESULTADO: PASS',
);
