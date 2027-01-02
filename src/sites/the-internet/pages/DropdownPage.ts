import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class DropdownPage extends BasePage {
  readonly path = '/dropdown';
  protected readonly readyLocator: Locator;
  private readonly list: Locator;
  private readonly options: Locator;
  private readonly selected: Locator;

  constructor(page: Page) {
    super(page);
    // No tiene nombre accesible; es la unica lista de la pagina.
    this.list = page.getByRole('combobox');
    this.options = this.list.getByRole('option');
    this.selected = this.list.getByRole('option', { selected: true });
    this.readyLocator = page.getByRole('heading', { name: 'Dropdown List' });
  }

  async choose(option: string): Promise<void> {
    await this.selectOption(this.list, option, 'la lista');
  }

  async expectOptions(names: string[]): Promise<void> {
    await expect(this.options).toHaveText(names);
  }

  /** Comprueba que es la unica opcion seleccionada. */
  async expectSelected(name: string): Promise<void> {
    await expect(this.selected).toHaveText([name]);
  }

  /** Comprueba que es la unica opcion que no se puede elegir. */
  async expectOnlyDisabled(name: string): Promise<void> {
    await expect(this.list.getByRole('option', { disabled: true })).toHaveText([name]);
  }
}
