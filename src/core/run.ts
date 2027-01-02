import fs from 'node:fs';
import path from 'node:path';
import { env } from './env';

/**
 * Carpeta propia de cada ejecucion: reports/<RUN_ID>.
 * El proceso principal fija RUN_ID y los workers lo heredan, porque cada uno vuelve a cargar el config.
 */
function resolveRunId(): string {
  const current = process.env.RUN_ID;
  if (current && process.env.RUN_ID_READY === current) return current;

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').replace('Z', '');
  // El numero de proceso distingue dos ejecuciones lanzadas en el mismo milisegundo.
  const id = current || [stamp, env.SITE, env.ENV, process.pid].filter(Boolean).join('_');
  if (!/^\w[\w.-]*$/.test(id)) {
    throw new Error(`RUN_ID="${id}" no es valido: usa letras, numeros, puntos, guiones y guiones bajos`);
  }
  if (fs.existsSync(path.join('reports', id))) {
    throw new Error(`Ya existe reports/${id}: usa otro RUN_ID para no mezclar evidencias`);
  }
  process.env.RUN_ID = id;
  process.env.RUN_ID_READY = id;
  return id;
}

export const runDir = `reports/${resolveRunId()}`;
