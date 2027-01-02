#!/usr/bin/env node
// Crea una copia desechable del proyecto para alterar codigo sin tocar el original. Imprime su ruta.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyProject } from './project-copy.mjs';

const target = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-sandbox-'));
copyProject(target);
console.log(target);
