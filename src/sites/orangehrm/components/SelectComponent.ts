import { Locator, Page, expect } from '@playwright/test';
import { FieldComponent } from './FieldComponent';

/** Desplegable propio de la aplicacion: no es un <select>. */
export class SelectComponent extends FieldComponent {
  private readonly selected: Locator;

  constructor(page: Page, name: string) {
    super(page, name);
    this.selected = this.root.locator('.oxd-select-text-input');
  }

  async choose(option: string): Promise<void> {
    await this.step(`Elegir "${option}" en ${this.name}`, async () => {
      await this.selected.click();
      await this.page.getByRole('option', { name: option, exact: true }).click();
    });
  }

  /** Quita una opcion de un desplegable de seleccion multiple. */
  async remove(option: string): Promise<void> {
    await this.step(`Quitar "${option}" de ${this.name}`, () =>
      this.root.locator('.oxd-chip').filter({ hasText: option }).locator('.bi-x').click(),
    );
  }

  async expectSelected(option: string): Promise<void> {
    await expect(this.selected).toHaveText(option);
  }
}
