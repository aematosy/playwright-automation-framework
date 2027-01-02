import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

export class DeleteDialogComponent extends BaseComponent {
  private readonly cancelButton: Locator;
  private readonly confirmButton: Locator;

  constructor(page: Page) {
    super(page, page.locator('.orangehrm-dialog-popup'));
    this.cancelButton = this.root.getByRole('button', { name: 'No, Cancel' });
    this.confirmButton = this.root.getByRole('button', { name: 'Yes, Delete' });
  }

  async expectOpen(): Promise<void> {
    await expect(this.root).toContainText('Are you Sure?');
  }

  async cancel(): Promise<void> {
    await this.step('Cancelar el borrado', () => this.cancelButton.click());
    await expect(this.root).toBeHidden();
  }

  async confirm(): Promise<void> {
    await this.step('Confirmar el borrado', () => this.confirmButton.click());
  }
}
