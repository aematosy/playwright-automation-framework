import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

export class SideMenuComponent extends BaseComponent {
  private readonly search: Locator;
  private readonly options: Locator;

  constructor(page: Page) {
    super(page, page.getByRole('navigation', { name: 'Sidepanel' }));
    this.search = this.root.getByPlaceholder('Search');
    this.options = this.root.getByRole('listitem');
  }

  async filter(text: string): Promise<void> {
    await this.step(`Filtrar el menu por "${text}"`, () => this.search.fill(text));
  }

  async expectOptions(names: string[]): Promise<void> {
    await expect(this.options).toHaveText(names);
  }
}
