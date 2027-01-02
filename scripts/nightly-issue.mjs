#!/usr/bin/env node
// Aviso de la ejecucion nocturna en una sola incidencia de GitHub: la abre, la actualiza y la cierra al recuperarse.
// Uso: node scripts/nightly-issue.mjs <carpeta con aviso.json e historial.md>. Necesita gh, GH_TOKEN y GITHUB_REPOSITORY.
import { spawnSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';

const LABEL = 'ejecucion-nocturna';
const dir = process.argv[2];
const repo = process.env.GITHUB_REPOSITORY;
if (!dir || !repo) {
  console.error('Uso: GITHUB_REPOSITORY=<dueno/repo> node scripts/nightly-issue.mjs <carpeta>');
  process.exit(1);
}

function gh(args, input) {
  const { status, stdout, stderr, error } = spawnSync('gh', args, { input, encoding: 'utf-8' });
  if (error || status) throw new Error(`gh ${args.slice(0, 2).join(' ')}: ${error?.message ?? stderr}`);
  return stdout.trim();
}

const alert = JSON.parse(fs.readFileSync(path.join(dir, 'aviso.json'), 'utf-8'));
const run = process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : '(ejecucion local)';
// La lista de problemas va oculta en el texto: asi se sabe si cambio desde el ultimo aviso.
const fingerprint = `<!-- problemas:${Buffer.from(JSON.stringify(alert.problems)).toString('base64')} -->`;
const report = fs.readFileSync(path.join(dir, 'historial.md'), 'utf-8');
const body = `${report.slice(0, 50_000)}\n\nEjecucion: ${run}\n\nSe actualiza cada noche y se cierra sola cuando todo pasa.\n`;

const [open] = JSON.parse(
  gh([
    'issue',
    'list',
    '-R',
    repo,
    '--label',
    LABEL,
    '--state',
    'open',
    '--json',
    'number,body',
    '--limit',
    '1',
  ]),
);
const comment = (text) => gh(['issue', 'comment', String(open.number), '-R', repo, '--body-file', '-'], text);

if (!alert.failed) {
  if (open) {
    comment(`Todo volvio a pasar: ${run}`);
    gh(['issue', 'close', String(open.number), '-R', repo]);
    console.log(`Incidencia #${open.number} cerrada`);
  } else console.log('Sin problemas y sin incidencia abierta');
} else if (open) {
  gh(
    ['issue', 'edit', String(open.number), '-R', repo, '--title', alert.title, '--body-file', '-'],
    body + fingerprint,
  );
  // Editar no envia notificaciones y comentar si: solo se comenta cuando cambian los problemas.
  if (!open.body.includes(fingerprint)) comment(`Cambiaron los problemas. ${alert.title}: ${run}`);
  console.log(`Incidencia #${open.number} actualizada`);
} else {
  gh([
    'label',
    'create',
    LABEL,
    '-R',
    repo,
    '--color',
    'B60205',
    '--description',
    'Fallos nocturnos',
    '--force',
  ]);
  console.log(
    gh(
      ['issue', 'create', '-R', repo, '--title', alert.title, '--label', LABEL, '--body-file', '-'],
      body + fingerprint,
    ),
  );
}
