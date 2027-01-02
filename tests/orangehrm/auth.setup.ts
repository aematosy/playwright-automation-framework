import { test as setup } from '@sites/orangehrm/fixtures';
import { authenticate } from '@sites/orangehrm/session';
import { authFile } from '@core/env';

// En el archivo y no en el proyecto: asi tambien prevalece sobre `--trace on`.
setup.use({ trace: 'off' });

setup('autenticar al administrador y guardar sesion', async ({ page }) => {
  await authenticate(page);
  await page.context().storageState({ path: authFile });
});
