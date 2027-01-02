import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

/** Ejemplo 2: el resultado no existe en el DOM hasta que termina la carga. */
export class DynamicLoadingPage extends BasePage {
  readonly path = '/dynamic_loading/2';
  protected readonly readyLocator: Locator;
  private readonly startButton: Locator;
  private readonly loading: Locator;
  private readonly result: Locator;

  constructor(page: Page) {
    super(page);
    this.startButton = page.getByRole('button', { name: 'Start' });
    this.loading = page.getByText('Loading...');
    this.result = page.getByText('Hello World!', { exact: true });
    this.readyLocator = this.startButton;
  }

  async start(): Promise<void> {
    await this.click(this.startButton, 'Start');
  }

  async expectNoResult(): Promise<void> {
    await expect(this.result).toHaveCount(0);
  }

  async expectLoading(): Promise<void> {
    await expect(this.loading).toBeVisible();
  }

  async expectResult(): Promise<void> {
    await expect(this.result).toBeVisible();
    await expect(this.loading).toBeHidden();
  }
}
