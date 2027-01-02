import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

/** Pestana que abre WindowsPage. */
export class NewWindowPage extends BasePage {
  readonly path = '/windows/new';
  protected readonly readyLocator: Locator;
  private readonly heading: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading');
    this.readyLocator = this.heading;
  }

  async expectHeading(text: string): Promise<void> {
    await expect(this.heading).toHaveText(text);
  }
}

export class WindowsPage extends BasePage {
  readonly path = '/windows';
  protected readonly readyLocator: Locator;
  private readonly heading: Locator;
  private readonly openLink: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { level: 3 });
    this.openLink = page.getByRole('link', { name: 'Click Here' });
    this.readyLocator = this.openLink;
  }

  async expectContent(): Promise<void> {
    await expect(this.heading).toHaveText('Opening a new window');
    await expect(this.openLink).toBeVisible();
  }

  async openNewWindow(): Promise<NewWindowPage> {
    return this.step('Abrir la pestana nueva', async () => {
      const [popup] = await Promise.all([this.page.waitForEvent('popup'), this.openLink.click()]);
      return new NewWindowPage(popup).waitUntilLoaded();
    });
  }
}
