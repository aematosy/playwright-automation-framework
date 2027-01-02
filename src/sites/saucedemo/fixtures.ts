import { test as base, expect } from '@core/fixtures';
import { appCredentials, authFile } from '@core/env';
import { SessionState, isSessionValidFor, readSession } from '@core/session';
import { loadSiteData } from '@utils/dataFactory';
import { LoginPage } from './pages/LoginPage';
import { InventoryPage } from './pages/InventoryPage';
import { CartPage } from './pages/CartPage';
import { ProductPage } from './pages/ProductPage';
import { CheckoutCompletePage, CheckoutInfoPage, CheckoutOverviewPage } from './pages/CheckoutPages';
import { SESSION_COOKIE, authenticate } from './session';
import { Product, UserCredentials, UserKey } from './types';

type SauceFixtures = {
  loginPage: LoginPage;
  inventoryPage: InventoryPage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutInfoPage: CheckoutInfoPage;
  checkoutOverviewPage: CheckoutOverviewPage;
  checkoutCompletePage: CheckoutCompletePage;
  users: Record<UserKey, UserCredentials>;
  products: Product[];
};

type SauceWorkerFixtures = {
  /** Sesion renovada por este worker; nunca se comparte con otros. */
  renewedSession: { state?: SessionState };
};

export const test = base.extend<SauceFixtures, SauceWorkerFixtures>({
  renewedSession: [async ({}, use) => use({}), { scope: 'worker' }],

  // Reutiliza la sesion de auth.setup.ts y la renueva si caducaria durante el test.
  // El navegador auxiliar solo se abre al renovar, y se cierra antes de que empiece el trace.
  storageState: async (
    { storageState, renewedSession, playwright, browserName, baseURL, ignoreHTTPSErrors, testIdAttribute },
    use,
    testInfo,
  ) => {
    if (storageState !== authFile) return use(storageState);

    const isValid = (state?: SessionState) => isSessionValidFor(state, SESSION_COOKIE, testInfo.timeout);
    const saved = readSession(authFile);
    if (isValid(saved)) return use(saved);

    if (!isValid(renewedSession.state)) {
      playwright.selectors.setTestIdAttribute(testIdAttribute);
      const browser = await playwright[browserName].launch();
      try {
        const page = await browser.newPage({ baseURL, ignoreHTTPSErrors });
        renewedSession.state = await authenticate(page);
      } finally {
        await browser.close();
      }
    }
    await use(renewedSession.state);
  },

  loginPage: ({ page }, use) => use(new LoginPage(page)),
  inventoryPage: ({ page }, use) => use(new InventoryPage(page)),
  productPage: ({ page }, use) => use(new ProductPage(page)),
  cartPage: ({ page }, use) => use(new CartPage(page)),
  checkoutInfoPage: ({ page }, use) => use(new CheckoutInfoPage(page)),
  checkoutOverviewPage: ({ page }, use) => use(new CheckoutOverviewPage(page)),
  checkoutCompletePage: ({ page }, use) => use(new CheckoutCompletePage(page)),
  // El usuario principal sale de la configuracion; users.json solo tiene los usuarios especiales de la demo.
  users: async ({}, use) => {
    const demoUsers = loadSiteData<Record<Exclude<UserKey, 'standard'>, UserCredentials>>(
      'saucedemo',
      'users',
    );
    await use({ ...demoUsers, standard: appCredentials() });
  },
  products: async ({}, use) => use(loadSiteData('saucedemo', 'products')),
});

export { expect };
