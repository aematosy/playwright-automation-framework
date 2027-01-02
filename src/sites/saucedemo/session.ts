import type { Page } from '@playwright/test';
import { appCredentials } from '@core/env';
import { SessionState } from '@core/session';
import { InventoryPage } from './pages/InventoryPage';
import { LoginPage } from './pages/LoginPage';

/** La demo la crea con 10 minutos de vida. */
export const SESSION_COOKIE = 'session-username';

/** Inicia sesion con el usuario principal y devuelve el estado reutilizable. */
export async function authenticate(page: Page): Promise<SessionState> {
  const loginPage = new LoginPage(page);
  await loginPage.open();
  await loginPage.login(appCredentials());
  await new InventoryPage(page).waitUntilLoaded();
  return page.context().storageState();
}
