import { test as setup } from '@sites/saucedemo/fixtures';
import { authenticate } from '@sites/saucedemo/session';
import { authFile } from '@core/env';

// En el archivo y no en el proyecto: asi tambien prevalece sobre `--trace on`.
setup.use({ trace: 'off' });

setup('autenticar usuario estandar y guardar sesion', async ({ page }) => {
  await authenticate(page);
  await page.context().storageState({ path: authFile });
});
