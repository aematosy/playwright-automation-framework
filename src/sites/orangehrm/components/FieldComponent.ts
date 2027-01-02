import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

/** Las etiquetas no estan asociadas a su campo: getByLabel no sirve en esta aplicacion. */
const groupByLabel = (page: Page, label: string) =>
  page
    .locator('.oxd-input-group')
    .filter({ has: page.locator('label').filter({ hasText: new RegExp(`^${label}$`) }) });

/** Campo de formulario con su mensaje de validacion, localizado por su etiqueta. */
export class FieldComponent extends BaseComponent {
  protected readonly input: Locator;
  private readonly error: Locator;

  constructor(
    page: Page,
    protected readonly name: string,
    root: Locator = groupByLabel(page, name),
  ) {
    super(page, root);
    this.input = root.locator('input');
    this.error = root.locator('.oxd-input-field-error-message');
  }

  /** Para los campos del nombre completo, que comparten una sola etiqueta. */
  static byPlaceholder(page: Page, placeholder: string): FieldComponent {
    const group = page
      .locator('.oxd-input-group')
      .filter({ has: page.getByPlaceholder(placeholder, { exact: true }) })
      .filter({ hasNot: page.locator('.oxd-input-group') });
    return new FieldComponent(page, placeholder, group);
  }

  async fill(value: string, { secret = false } = {}): Promise<void> {
    await this.step(`Escribir "${secret ? '***' : value}" en ${this.name}`, () => this.input.fill(value));
  }

  /** Los formularios se pintan antes de recibir sus datos. */
  async waitUntilFilled(): Promise<void> {
    await expect(this.input, `${this.name} no cargo`).not.toHaveValue('');
  }

  async expectValue(value: string): Promise<void> {
    await expect(this.input).toHaveValue(value);
  }

  async expectError(message: string): Promise<void> {
    await expect(this.error).toHaveText(message);
  }

  async expectSomeError(): Promise<void> {
    await expect(this.error, `${this.name} deberia mostrar un error de validacion`).toBeVisible();
  }

  async expectNoError(): Promise<void> {
    await expect(this.error).toBeHidden();
  }
}
