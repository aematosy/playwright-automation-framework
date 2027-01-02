import type { Page } from '@playwright/test';
import { appCredentials } from '@core/env';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';

/** Para los tests que empiezan sin sesion. */
export const NO_SESSION = { cookies: [], origins: [] };

/** Inicia sesion por la interfaz con el usuario principal. */
export async function authenticate(page: Page): Promise<void> {
  const loginPage = new LoginPage(page);
  await loginPage.open();
  await loginPage.login(appCredentials());
  await new DashboardPage(page).waitUntilLoaded();
}
