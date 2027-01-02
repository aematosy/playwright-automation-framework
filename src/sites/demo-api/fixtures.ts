import { test as base, expect } from '@core/fixtures';
import { StoreService } from './api/StoreService';
import { ShopPage } from './pages/ShopPage';

type DemoApiFixtures = {
  store: StoreService;
  shopPage: ShopPage;
};

export const test = base.extend<DemoApiFixtures>({
  store: ({ apiRequest }, use) => use(new StoreService(apiRequest)),
  shopPage: ({ page }, use) => use(new ShopPage(page)),
});

export { expect };
