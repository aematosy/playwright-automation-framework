import { test as base, expect } from '@core/fixtures';
import { AboutScreen } from './pages/AboutScreen';

type DeviceSettingsFixtures = {
  aboutScreen: AboutScreen;
};

export const test = base.extend<DeviceSettingsFixtures>({
  aboutScreen: ({ app }, use) => use(new AboutScreen(app)),
});

export { expect };
