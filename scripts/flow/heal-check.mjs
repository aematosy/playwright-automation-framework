#!/usr/bin/env node
// Limita lo que puede cambiar una reparacion: como se interactua (localizadores), nunca que se comprueba.
// Compara el arbol de trabajo con un commit. Uso: npm run flow:heal-check [-- --base <commit>]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import ts from 'typescript';

const args = process.argv.slice(2);
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'HEAD';
const git = (...command) => execFileSync('git', command, { encoding: 'utf-8' });

const ALLOWED = /^src\/sites\/[^/]+\/(pages|components)\/.+\.ts$/;
const LOCATORS = /^(getBy\w+|locator|frameLocator)$/;
/** Metodos cuyo argumento es un texto que ve el usuario. */
const VISIBLE_TEXT = /getBy(Text|Label|Placeholder|AltText|Title)\(|\bname:|hasText:/;
/** Construcciones que pueden ocultar un fallo. */
const HIDING = [
  [ts.isTryStatement, 'try/catch'],
  [ts.isIfStatement, 'if'],
  [ts.isConditionalExpression, 'condicional ?:'],
  [(n) => ts.isCallExpression(n) && n.expression.name?.text === 'catch', '.catch()'],
  [
    (n) => ts.isCallExpression(n) && ['or', 'first', 'last', 'nth'].includes(n.expression.name?.text),
    'or/first/last/nth',
  ],
  [(n) => ts.isCallExpression(n) && n.expression.name?.text === 'waitForTimeout', 'espera fija'],
  [(n) => ts.isPropertyAssignment(n) && ['timeout', 'force'].includes(n.name.getText()), 'timeout/force'],
];

/** Texto en una linea, para que un cambio de formato no parezca un cambio de codigo. */
const oneLine = (text) =>
  text
    .replace(/,\s*\n\s*/g, ', ')
    .replace(/\s*\n\s*/g, '')
    .replace(/, \)/g, ')');
const compact = (node) => oneLine(node.getText());

/** Comprobacion sin los argumentos de sus localizadores: esos si se pueden reparar; el resto no. */
function checkText(node) {
  const start = node.getStart();
  const cuts = [];
  const visit = (n) => {
    if (ts.isCallExpression(n) && LOCATORS.test(n.expression.name?.text ?? '')) {
      cuts.push([n.expression.name.getStart() - start, n.getEnd() - start]);
      visit(n.expression.expression);
    } else ts.forEachChild(n, visit);
  };
  visit(node);
  let text = node.getText();
  for (const [from, to] of cuts.sort((x, y) => y[0] - x[0]))
    text = `${text.slice(0, from)}<localizador>${text.slice(to)}`;
  return oneLine(text);
}

/** Raiz de una cadena de llamadas: en `expect(x).not.toBe(1)`, `expect`. */
function rootOf(node) {
  let current = node;
  while (ts.isCallExpression(current) || ts.isPropertyAccessExpression(current)) current = current.expression;
  return current.getText();
}

function read(text) {
  const source = ts.createSourceFile('x.ts', text, ts.ScriptTarget.Latest, true);
  const found = { checks: [], locators: [], hiding: [] };
  const visit = (node, insideLocator) => {
    let locator = insideLocator;
    if (ts.isCallExpression(node)) {
      const name = node.expression.name?.text ?? '';
      const isMatcher = rootOf(node) === 'expect' && /^to[A-Z]/.test(name);
      // Tambien las comprobaciones hechas a traves de otra clase: this.toast.expectMessage('...').
      if (isMatcher || /^(expect|waitUntil)[A-Z]/.test(name)) found.checks.push(checkText(node));
      let chain = node;
      let isLocator = false;
      while (ts.isCallExpression(chain) && ts.isPropertyAccessExpression(chain.expression)) {
        if (LOCATORS.test(chain.expression.name.text)) isLocator = true;
        chain = chain.expression.expression;
      }
      if (isLocator && !insideLocator) {
        found.locators.push(compact(node));
        locator = true;
      }
    }
    for (const [matches, name] of HIDING) if (matches(node)) found.hiding.push(name);
    ts.forEachChild(node, (child) => visit(child, locator));
  };
  visit(source, false);
  return found;
}

/** Elementos de `a` que no estan en `b`, contando repetidos. */
function missing(a, b) {
  const rest = [...b];
  return a.filter((item) => {
    const index = rest.indexOf(item);
    if (index >= 0) rest.splice(index, 1);
    return index < 0;
  });
}

const changed = [
  ...git('diff', '--name-status', '--no-renames', base).trim().split('\n'),
  ...git('ls-files', '--others', '--exclude-standard')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((file) => `A\t${file}`),
]
  .filter(Boolean)
  .map((line) => line.split('\t'));

const problems = [];
const healed = [];
for (const [status, file] of changed) {
  if (!ALLOWED.test(file)) {
    problems.push(
      `${file}: fuera de pages/ y components/. Tests, datos, configuracion y nucleo no se reparan`,
    );
    continue;
  }
  if (status !== 'M') {
    problems.push(`${file}: una reparacion no crea ni borra archivos`);
    continue;
  }
  const before = read(git('show', `${base}:${file}`));
  const after = read(fs.readFileSync(file, 'utf-8'));
  for (const check of missing(before.checks, after.checks))
    problems.push(`${file}: comprobacion eliminada o cambiada: ${check}`);
  for (const name of missing(after.hiding, before.hiding))
    problems.push(`${file}: agrega ${name}, que puede ocultar un fallo`);
  const removed = missing(before.locators, after.locators);
  const added = missing(after.locators, before.locators);
  if (removed.length || added.length) healed.push({ file, removed, added });
}

if (!changed.length) problems.push(`no hay cambios respecto a ${base}`);
for (const { file, removed, added } of healed) {
  console.log(`\n${file}`);
  removed.forEach((locator) => console.log(`  - ${locator}`));
  added.forEach((locator) => console.log(`  + ${locator}`));
  if ([...removed, ...added].some((locator) => VISIBLE_TEXT.test(locator)))
    console.log(
      '  CONFIRMAR: cambia un texto o nombre visible. Puede ser un cambio de diseno o un defecto de la pagina',
    );
}
if (problems.length) console.log(`\n${problems.map((p) => `NO PERMITIDO ${p}`).join('\n')}`);
console.log(problems.length ? '\nRESULTADO: NO CONFORME' : '\nRESULTADO: PASS');
process.exit(problems.length ? 1 : 0);
