#!/usr/bin/env node
// Plan aprobado como contrato entre quien decide y quien escribe. El formato esta en .claude/skills/plan-tests/template.md.
// Uso: npm run flow:contract -- <check|approve|status|scope> plans/<nombre>.md
//   check    el plan esta completo y sin preguntas abiertas
//   approve  guarda el plan y una foto del proyecto. Solo tras el si de la persona
//   status   antes de escribir: ni el plan ni sus archivos han cambiado desde la aprobacion
//   scope    al terminar: se cambio justo lo aprobado y cada caso tiene su test
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const [command, file] = args.filter((a) => !a.startsWith('--'));
if (!['check', 'approve', 'status', 'scope'].includes(command) || !file || !fs.existsSync(file)) {
  console.error('Uso: npm run flow:contract -- <check|approve|status|scope> plans/<nombre>.md');
  process.exit(1);
}

const finish = (problems, ok) => {
  problems.forEach((p) => console.log(`NO CONFORME ${p}`));
  console.log(problems.length ? '\nRESULTADO: NO CONFORME' : `${ok}\n\nRESULTADO: PASS`);
  process.exit(problems.length ? 1 : 0);
};
const approvalFile = `${file}.aprobado.json`;
const hash = (content) => createHash('sha256').update(content).digest('hex');

const text = fs.readFileSync(file, 'utf-8');
/** Las secciones se reconocen con tilde o sin ella. */
const plain = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').trim();
const sections = Object.fromEntries(
  text
    .split(/^## /m)
    .slice(1)
    .map((part) => [plain(part.split('\n')[0]), part.split('\n').slice(1).join('\n').trim()]),
);
const site = /^- Sitio:\s*(\S+)/m.exec(text)?.[1];

/** Filas de la tabla de una seccion, como objetos con el nombre de cada columna. */
function table(name) {
  const [head, , ...rows] = (sections[name] ?? '')
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) =>
      line
        .trim()
        .replace(/^\||\|$/g, '')
        .split(/(?<!\\)\|/)
        .map((cell) =>
          cell
            .trim()
            .replace(/\\\|/g, '|')
            .replace(/^`([^`]*)`$/, '$1'),
        ),
    );
  return rows.map((row) => Object.fromEntries(head.map((column, i) => [column, row[i] ?? ''])));
}
const planned = table('Archivos');
const cases = table('Casos');
const isNone = (name) => /^ningun[ao]?\.?$/i.test(sections[name] ?? '');

function incomplete() {
  const problems = [];
  const titles = [...text.matchAll(/^## (.+)/gm)].map(([, title]) => plain(title));
  for (const title of new Set(titles.filter((t, i) => titles.indexOf(t) !== i)))
    problems.push(`la seccion "${title}" esta repetida`);
  const required = ['Alcance', 'Evidencia', 'Casos', 'Archivos', 'Criterios de aceptacion', 'Permisos'];
  for (const name of [...required, 'Posibles defectos', 'Preguntas'])
    if (!sections[name]) problems.push(`falta la seccion "${name}" o esta vacia`);
  const gaps = fs.readFileSync('.claude/skills/plan-tests/template.md', 'utf-8').match(/<[^>\n]+>/g);
  for (const gap of new Set(gaps)) if (text.includes(gap)) problems.push(`queda sin rellenar ${gap}`);
  if (sections.Preguntas && !isNone('Preguntas'))
    problems.push('hay preguntas abiertas: resuelvelas con la persona y escribe "Ninguna"');
  if (!site) problems.push('falta "- Sitio: nombre", o "- Sitio: framework"');
  else if (site !== 'framework' && !fs.existsSync(`src/sites/${site}`))
    problems.push(`no existe src/sites/${site}`);

  if (!table('Evidencia').length) problems.push('Evidencia necesita al menos una fila');
  for (const { Hecho, Tipo, Fuente } of table('Evidencia')) {
    if (!['OBSERVADO', 'INFERIDO', 'NO ENCONTRADO'].includes(Tipo))
      problems.push(`evidencia "${Hecho}": el tipo es OBSERVADO, INFERIDO o NO ENCONTRADO`);
    if (!Fuente) problems.push(`evidencia "${Hecho}": falta la fuente`);
  }
  if (!cases.length && !(site === 'framework' && isNone('Casos')))
    problems.push('Casos necesita al menos una fila; solo un plan del framework puede decir "Ninguno"');
  for (const row of cases)
    for (const column of ['ID', 'Test', 'Resultado esperado', 'Fuente'])
      if (!row[column]) problems.push(`caso "${row.ID || row.Test}": falta "${column}"`);
  const tags = fs.readFileSync('eslint.config.mjs', 'utf-8');
  for (const { ID, Nivel, Prioridad } of cases) {
    if (!/^(Web|API|Web y API)$/.test(Nivel)) problems.push(`caso ${ID}: el nivel es Web, API o Web y API`);
    const used = Prioridad?.match(/@[\w-]+/g) ?? [];
    if (!used.length) problems.push(`caso ${ID}: falta la etiqueta en Prioridad`);
    for (const tag of used)
      if (!tags.includes(`'${tag}'`))
        problems.push(`caso ${ID}: ${tag} no esta declarada en eslint.config.mjs`);
  }
  for (const column of ['ID', 'Test']) {
    const values = cases.map((row) => row[column]);
    for (const value of new Set(values.filter((v, i) => v && values.indexOf(v) !== i)))
      problems.push(`hay dos casos con el mismo ${column}: "${value}"`);
  }

  if (!planned.length) problems.push('Archivos necesita al menos una fila');
  for (const { Archivo, Cambio } of planned) {
    if (
      !Archivo ||
      path.isAbsolute(Archivo) ||
      path.normalize(Archivo) !== Archivo ||
      /^\.\.|\/$/.test(Archivo)
    )
      problems.push(`"${Archivo}" no es la ruta de un archivo desde la raiz del proyecto`);
    if (!['crear', 'modificar', 'borrar'].includes(Cambio))
      problems.push(`${Archivo}: el cambio es crear, modificar o borrar`);
  }
  if (
    cases.length &&
    !planned.some(({ Archivo, Cambio }) => Cambio !== 'borrar' && /^tests\/.+\.spec\.ts$/.test(Archivo))
  )
    problems.push('hay casos, pero ningun .spec.ts que se cree o modifique en Archivos');
  return problems;
}

/** Huella de cada archivo del proyecto que Git no ignora. */
function snapshot() {
  const files = execFileSync('git', ['ls-files', '-z', '-c', '-o', '--exclude-standard'], {
    encoding: 'utf-8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return Object.fromEntries(
    [...new Set(files.split('\0').filter(Boolean))]
      .filter((f) => ![file, approvalFile].some((own) => path.relative(own, f) === ''))
      .map((f) => [f, fs.lstatSync(f, { throwIfNoEntry: false })])
      .filter(([, info]) => info?.isFile() || info?.isSymbolicLink())
      .map(([f, info]) => [f, hash(info.isFile() ? fs.readFileSync(f) : `enlace a ${fs.readlinkSync(f)}`)]),
  );
}
const changesSince = (before) => {
  const now = snapshot();
  return [...new Set([...Object.keys(before), ...Object.keys(now)])]
    .filter((f) => before[f] !== now[f])
    .sort();
};

const approval = fs.existsSync(approvalFile) && JSON.parse(fs.readFileSync(approvalFile, 'utf-8'));

/** El plan sigue siendo el aprobado. */
const notApproved = () => {
  if (!approval) return ['el plan no esta aprobado: ensenalo a la persona y espera su si'];
  return approval.plan === hash(text)
    ? []
    : ['el plan cambio despues de aprobarse: necesita otra aprobacion'];
};

if (command === 'check' || command === 'approve') {
  const problems = incomplete();
  // Con el trabajo empezado se conserva la foto inicial: si no, se perderia de vista lo que ya cambio.
  const keep = args.includes('--keep') && approval;
  const changed = approval && command === 'approve' ? changesSince(approval.files) : [];
  if (changed.length && !keep && !args.includes('--restart'))
    finish([
      `ya habia una aprobacion y desde entonces cambio: ${changed.join(', ')}. ` +
        'Usa --keep si es trabajo de este plan, o --restart si es ajeno y se acepta como punto de partida',
    ]);
  const before = keep ? approval.files : snapshot();
  for (const { Archivo, Cambio } of planned) {
    if (Cambio === 'crear' && before[Archivo]) problems.push(`${Archivo}: ya existe, no se puede crear`);
    if (['modificar', 'borrar'].includes(Cambio) && !before[Archivo]) problems.push(`${Archivo}: no existe`);
  }
  if (command === 'approve' && !problems.length)
    fs.writeFileSync(approvalFile, JSON.stringify({ plan: hash(text), files: before }, null, 1));
  const assumed = cases.filter(({ Fuente }) => /supuest/i.test(Fuente)).map(({ ID }) => ID);
  if (assumed.length) console.log(`CONFIRMAR   casos basados en un supuesto: ${assumed.join(', ')}`);
  finish(
    problems,
    `${planned.length} archivos, ${cases.length} casos${command === 'approve' ? '. Aprobado' : ''}`,
  );
}

if (command === 'status') {
  const problems = notApproved();
  if (approval) {
    const mine = planned.map(({ Archivo }) => Archivo);
    const changed = changesSince(approval.files);
    changed
      .filter((f) => mine.includes(f))
      .forEach((f) =>
        problems.push(
          `${f}: cambio desde la aprobacion. Si no lo cambiaste tu, el plan puede no valer; si ya empezaste, usa scope`,
        ),
      );
    const others = changed.filter((f) => !mine.includes(f));
    if (others.length) console.log(`AVISO       tambien cambio, fuera del plan: ${others.join(', ')}`);
  }
  if (sections['Posibles defectos'] && !isNone('Posibles defectos'))
    console.log(`CONFIRMAR   posibles defectos de la aplicacion:\n${sections['Posibles defectos']}\n`);
  finish(problems, 'El proyecto esta como cuando se aprobo el plan');
}

if (command === 'scope') {
  const problems = notApproved();
  if (problems.length) finish(problems);
  const changed = changesSince(approval.files);
  for (const f of changed) {
    const row = planned.find(({ Archivo }) => Archivo === f);
    const done = !approval.files[f] ? 'crear' : fs.existsSync(f) ? 'modificar' : 'borrar';
    if (!row) problems.push(`${f}: no esta en el plan (${done})`);
    else if (row.Cambio !== done) problems.push(`${f}: el plan decia ${row.Cambio} y se hizo ${done}`);
  }
  for (const { Archivo } of planned)
    if (!changed.includes(Archivo)) problems.push(`${Archivo}: esta en el plan y no se cambio`);

  const specs = planned
    .map(({ Archivo }) => Archivo)
    .filter((f) => /\.spec\.ts$/.test(f) && fs.existsSync(f));
  if (cases.length) {
    if (!specs.length) finish([...problems, 'no queda ningun spec con los casos del plan']);
    const titles = new Set();
    try {
      const output = execFileSync(
        'playwright',
        ['test', '--list', '--reporter=json', '--no-deps', ...specs],
        {
          encoding: 'utf-8',
          env: { ...process.env, SITE: site },
          shell: process.platform === 'win32',
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      const visit = (suite) => {
        suite.specs?.forEach((s) => titles.add(s.title));
        suite.suites?.forEach(visit);
      };
      JSON.parse(output.slice(output.indexOf('{'))).suites.forEach(visit);
    } catch (error) {
      problems.push(
        `Playwright no pudo listar los tests: ${String(error.stdout || error.message).slice(0, 400)}`,
      );
    }
    for (const { ID, Test } of cases)
      if (!titles.has(Test)) problems.push(`caso ${ID}: no hay ningun test llamado "${Test}"`);
  }
  finish(
    problems,
    `Se cambio justo lo aprobado: ${planned.length} archivos y ${cases.length} casos con su test`,
  );
}
