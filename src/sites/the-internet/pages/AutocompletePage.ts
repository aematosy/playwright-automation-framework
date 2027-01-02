import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class AutocompletePage extends BasePage {
  readonly path = '/autocomplete';
  protected readonly readyLocator: Locator;
  private readonly fruit: Locator;
  private readonly list: Locator;
  private readonly options: Locator;
  private readonly highlighted: Locator;
  private readonly status: Locator;
  private readonly selection: Locator;

  constructor(page: Page) {
    super(page);
    this.fruit = page.getByRole('combobox', { name: 'Fruit' });
    this.list = page.getByRole('listbox');
    this.options = page.getByRole('option');
    this.highlighted = page.getByRole('option', { selected: true });
    this.status = page.locator('#status');
    this.selection = page.locator('#selected');
    this.readyLocator = this.fruit;
  }

  async search(text: string): Promise<void> {
    await this.fill(this.fruit, text, 'Fruit');
  }

  async pressKey(key: 'ArrowDown' | 'Enter'): Promise<void> {
    await this.step(`Pulsar ${key}`, () => this.fruit.press(key));
  }

  async expectSuggestions(names: string[]): Promise<void> {
    await expect(this.options).toHaveText(names);
  }

  async expectStatus(text: string): Promise<void> {
    await expect(this.status).toHaveText(text);
  }

  /** Comprueba que es la unica opcion marcada. */
  async expectHighlighted(name: string): Promise<void> {
    await expect(this.highlighted).toHaveText([name]);
  }

  async expectListClosed(): Promise<void> {
    await expect(this.list).toBeHidden();
  }

  async expectValue(value: string): Promise<void> {
    await expect(this.fruit).toHaveValue(value);
  }

  async expectSelection(text: string): Promise<void> {
    await expect(this.selection).toHaveText(text);
  }
}
