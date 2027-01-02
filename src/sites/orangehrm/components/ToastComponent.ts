import { Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

/** Aviso flotante. Desaparece solo: hay que comprobarlo justo despues de la accion. */
export class ToastComponent extends BaseComponent {
  constructor(page: Page) {
    super(page, page.locator('.oxd-toast'));
  }

  async expectMessage(message: string): Promise<void> {
    await expect(this.root.getByText(message, { exact: true })).toBeVisible();
  }

  async expectAny(): Promise<void> {
    await expect(this.root).toBeVisible();
  }
}
