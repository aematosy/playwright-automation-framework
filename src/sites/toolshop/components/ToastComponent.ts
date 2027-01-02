import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

/** Aviso flotante, comun a toda la tienda. Desaparece solo: hay que comprobarlo justo despues de la accion. */
export class ToastComponent extends BaseComponent {
  private readonly formError: Locator;

  constructor(page: Page) {
    super(page, page.getByRole('alert'));
    this.formError = page.locator('.alert-danger');
  }

  async expectMessage(message: string): Promise<void> {
    await expect(this.root).toHaveText(message);
  }

  /** Algun aviso de error, flotante o dentro del formulario. */
  async expectError(): Promise<void> {
    await expect(this.root.or(this.formError)).toBeVisible();
  }
}
