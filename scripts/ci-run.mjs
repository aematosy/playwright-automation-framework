#!/usr/bin/env node
// Ejecuta en una sola maquina lo mismo que el CI de GitHub y une los resultados: para Jenkins u otro CI, o en local.
// Uso: node scripts/ci-run.mjs [sitio] [ambiente] [filtro]. Vacios = todos los sitios del CI automatico.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';

const [site = '', envName = '', grep = ''] = process.argv.slice(2);
const node = (args, options) => spawnSync(process.execPath, args, { stdio: 'inherit', ...options });
const playwright = path.join('node_modules', '@playwright', 'test', 'cli.js');

const matrix = node(['scripts/ci-matrix.mjs', site, envName], {
  stdio: ['ignore', 'pipe', 'inherit'],
  encoding: 'utf-8',
});
if (matrix.status !== 0) process.exit(1);

const sites = new Map();
for (const job of JSON.parse(matrix.stdout).include) {
  sites.set(job.site, { ...job, projects: [...(sites.get(job.site)?.projects ?? []), job.project] });
}

// De todos los sitios y ambientes, no solo de los elegidos: ninguno debe ver los secretos de otro.
const prefixes = fs
  .readdirSync('tests', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => `${name.toUpperCase().replaceAll('-', '_')}_`);
const blobs = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-run-'));
const problems = [];

for (const job of sites.values()) {
  console.log(`\n=== ${job.site} (${job.projects.join(', ')}) ===`);
  // Cada sitio recibe solo sus secretos, con los mismos nombres que en GitHub: <SITIO>[_<AMBIENTE>]_APP_PASSWORD.
  const own = (name) => process.env[`${job.secrets}_${name}`];
  const shared = Object.entries(process.env).filter(([key]) => !prefixes.some((p) => key.startsWith(p)));
  const env = {
    ...Object.fromEntries(shared),
    ...dotenv.parse(own('DOTENV') ?? ''),
    ...(own('APP_USERNAME') ? { APP_USERNAME: own('APP_USERNAME') } : {}),
    ...(own('APP_PASSWORD') ? { APP_PASSWORD: own('APP_PASSWORD') } : {}),
    CI: 'true',
    SITE: job.site,
    ENV: job.env,
    // Los del CI, no los de la terminal o `.env`. Un sitio solo de API no usa ninguno.
    BROWSERS: job.projects.filter((name) => !['api', 'performance'].includes(name)).join() || 'chromium',
    PERFORMANCE: String(job.projects.includes('performance')),
    // Las capturas de referencia son del Linux de GitHub: en otra maquina las letras cambian.
    VISUAL: process.env.VISUAL || 'false',
  };
  if (
    node(['scripts/check-site.mjs', ...(job.projects.join() === 'api' ? ['api'] : [])], { env }).status !== 0
  ) {
    problems.push(`${job.site}: el sitio no responde`);
    continue;
  }
  const filter = grep ? ['--grep', grep, '--pass-with-no-tests'] : [];
  // El rendimiento se mide despues y solo: otros tests a la vez falsearian los tiempos.
  const isPerformance = (name) => name === 'performance';
  const groups = [job.projects.filter((name) => !isPerformance(name)), job.projects.filter(isPerformance)];
  for (const group of groups.filter(({ length }) => length)) {
    const label = `${job.site} (${group.join(', ')})`;
    const blob = path.join(blobs, `${job.site}-${group[0]}.zip`);
    const projects = group.map((name) => `--project=${name}`);
    const { status } = node([playwright, 'test', ...projects, '--add-reporter=blob', ...filter], {
      env: { ...env, PLAYWRIGHT_BLOB_OUTPUT_FILE: blob },
    });
    // Sin estado, el sistema cerro el proceso, por ejemplo por falta de memoria.
    if (status === null) problems.push(`${label}: la ejecucion se interrumpio`);
    else if (status) problems.push(`${label}: hay tests fallidos o intermitentes`);
    if (!fs.existsSync(blob)) problems.push(`${label}: no dejo resultados`);
  }
}

if (!fs.readdirSync(blobs).length) problems.push('ningun sitio llego a ejecutarse');
else if (node(['scripts/report.mjs', 'merge', blobs]).status !== 0)
  problems.push('no se pudo unir el reporte');
fs.rmSync(blobs, { recursive: true });

console.log(problems.length ? `\nNO CONFORME\n- ${problems.join('\n- ')}` : '\nPASS');
process.exit(problems.length ? 1 : 0);
