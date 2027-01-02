import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

export class FormComponent extends BaseComponent {
  private readonly saveButton: Locator;
  private readonly loader: Locator;

  constructor(page: Page, root: Locator = page.locator('form')) {
    super(page, root);
    this.saveButton = root.getByRole('button', { name: 'Save' });
    this.loader = root.locator('.oxd-form-loader');
  }

  async save(): Promise<void> {
    await this.step('Guardar', () => this.saveButton.click());
  }

  async doubleClickSave(): Promise<void> {
    await this.step('Doble clic en Guardar', () => this.saveButton.dblclick());
  }

  async expectSaving(): Promise<void> {
    await expect(this.loader).toBeVisible();
  }

  async waitUntilReady(): Promise<void> {
    await expect(this.loader, 'El formulario no cargo').toBeHidden();
  }
}
