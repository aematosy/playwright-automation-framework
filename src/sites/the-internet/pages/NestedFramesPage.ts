import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

/** Usa <frameset>: cada <frame> se localiza por su atributo name, que es estable. */
export class NestedFramesPage extends BasePage {
  readonly path = '/nested_frames';
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.locator('frame[name="frame-top"]');
  }

  /** Marcos dentro de frame-top. */
  async expectTopFrame(name: 'left' | 'middle' | 'right', text: string): Promise<void> {
    const frame = this.page
      .frameLocator('frame[name="frame-top"]')
      .frameLocator(`frame[name="frame-${name}"]`);
    await expect(frame.locator('body')).toHaveText(text);
  }

  async expectBottomFrame(text: string): Promise<void> {
    await expect(this.page.frameLocator('frame[name="frame-bottom"]').locator('body')).toHaveText(text);
  }
}
