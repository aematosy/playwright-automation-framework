import fs from 'node:fs';
import path from 'node:path';
import { authFile } from '@core/env';
import { test as setup } from '@sites/toolshop/fixtures';
import { authenticate } from '@sites/toolshop/session';

// En el archivo y no en el proyecto: asi tambien prevalece sobre `--trace on`.
setup.use({ trace: 'off' });

setup('autenticar al cliente de prueba y guardar sesion', async ({ apiRequest }) => {
  const state = await authenticate(apiRequest);
  fs.mkdirSync(path.dirname(authFile), { recursive: true });
  fs.writeFileSync(authFile, JSON.stringify(state));
});
