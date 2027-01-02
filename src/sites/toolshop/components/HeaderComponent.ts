import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

/** Menu superior, comun a toda la tienda. */
export class HeaderComponent extends BaseComponent {
  private readonly userMenu: Locator;

  constructor(page: Page) {
    super(page, page.getByRole('navigation'));
    this.userMenu = this.root.getByTestId('nav-menu');
  }

  async expectLoggedInAs(fullName: string): Promise<void> {
    await expect(this.userMenu).toHaveText(fullName);
  }
}
