import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class DynamicControlsPage extends BasePage {
  readonly path = '/dynamic_controls';
  protected readonly readyLocator: Locator;
  private readonly checkbox: Locator;
  private readonly removeButton: Locator;
  private readonly addButton: Locator;
  private readonly input: Locator;
  private readonly enableButton: Locator;
  private readonly disableButton: Locator;
  private readonly message: Locator;

  constructor(page: Page) {
    super(page);
    // Incluye los ocultos: quitar la casilla debe sacarla del DOM.
    this.checkbox = page.getByRole('checkbox', { includeHidden: true });
    this.removeButton = page.getByRole('button', { name: 'Remove', exact: true });
    this.addButton = page.getByRole('button', { name: 'Add', exact: true });
    // El campo no tiene nombre accesible.
    this.input = page.locator('#input-example input');
    this.enableButton = page.getByRole('button', { name: 'Enable', exact: true });
    this.disableButton = page.getByRole('button', { name: 'Disable', exact: true });
    this.message = page.locator('#message');
    this.readyLocator = page.getByRole('heading', { name: 'Dynamic Controls' });
  }

  async removeCheckbox(): Promise<void> {
    await this.click(this.removeButton, 'Remove');
  }

  async addCheckbox(): Promise<void> {
    await this.click(this.addButton, 'Add');
  }

  async enableInput(): Promise<void> {
    await this.click(this.enableButton, 'Enable');
  }

  async disableInput(): Promise<void> {
    await this.click(this.disableButton, 'Disable');
  }

  async write(text: string): Promise<void> {
    await this.fill(this.input, text, 'campo de texto');
  }

  async expectMessage(message: string): Promise<void> {
    await expect(this.message).toHaveText(message);
  }

  async expectCheckboxPresent(): Promise<void> {
    await expect(this.checkbox).toBeVisible();
    await expect(this.removeButton).toBeVisible();
  }

  async expectCheckboxAbsent(): Promise<void> {
    await expect(this.checkbox).toHaveCount(0);
    await expect(this.addButton).toBeVisible();
  }

  async expectInputEnabled(): Promise<void> {
    await expect(this.input).toBeEnabled();
  }

  async expectInputDisabled(): Promise<void> {
    await expect(this.input).toBeDisabled();
  }

  async expectInputValue(value: string): Promise<void> {
    await expect(this.input).toHaveValue(value);
  }
}
