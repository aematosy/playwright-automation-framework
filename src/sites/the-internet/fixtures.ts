import { test as base, expect } from '@core/fixtures';
import { AutocompletePage } from './pages/AutocompletePage';
import { DropdownPage } from './pages/DropdownPage';
import { DynamicControlsPage } from './pages/DynamicControlsPage';
import { DynamicLoadingPage } from './pages/DynamicLoadingPage';
import { HoversPage } from './pages/HoversPage';
import { JavaScriptAlertsPage } from './pages/JavaScriptAlertsPage';
import { LoginPage } from './pages/LoginPage';
import { NestedFramesPage } from './pages/NestedFramesPage';
import { SecurePage } from './pages/SecurePage';
import { TablesPage } from './pages/TablesPage';
import { UploadPage } from './pages/UploadPage';
import { WindowsPage } from './pages/WindowsPages';

type TheInternetFixtures = {
  loginPage: LoginPage;
  securePage: SecurePage;
  dynamicLoadingPage: DynamicLoadingPage;
  dynamicControlsPage: DynamicControlsPage;
  javaScriptAlertsPage: JavaScriptAlertsPage;
  tablesPage: TablesPage;
  nestedFramesPage: NestedFramesPage;
  windowsPage: WindowsPage;
  uploadPage: UploadPage;
  autocompletePage: AutocompletePage;
  hoversPage: HoversPage;
  dropdownPage: DropdownPage;
};

export const test = base.extend<TheInternetFixtures>({
  loginPage: ({ page }, use) => use(new LoginPage(page)),
  securePage: ({ page }, use) => use(new SecurePage(page)),
  dynamicLoadingPage: ({ page }, use) => use(new DynamicLoadingPage(page)),
  dynamicControlsPage: ({ page }, use) => use(new DynamicControlsPage(page)),
  javaScriptAlertsPage: ({ page }, use) => use(new JavaScriptAlertsPage(page)),
  tablesPage: ({ page }, use) => use(new TablesPage(page)),
  nestedFramesPage: ({ page }, use) => use(new NestedFramesPage(page)),
  windowsPage: ({ page }, use) => use(new WindowsPage(page)),
  uploadPage: ({ page }, use) => use(new UploadPage(page)),
  autocompletePage: ({ page }, use) => use(new AutocompletePage(page)),
  hoversPage: ({ page }, use) => use(new HoversPage(page)),
  dropdownPage: ({ page }, use) => use(new DropdownPage(page)),
});

export { expect };
