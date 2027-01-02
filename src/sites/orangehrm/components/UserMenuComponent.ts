import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

/** Menu del usuario, en la esquina superior derecha. */
export class UserMenuComponent extends BaseComponent {
  private readonly toggle: Locator;
  private readonly options: Locator;

  constructor(page: Page) {
    super(page, page.locator('.oxd-userdropdown'));
    this.toggle = this.root.locator('.oxd-userdropdown-tab');
    this.options = this.root.getByRole('menuitem');
  }

  async open(): Promise<void> {
    await this.step('Abrir el menu de usuario', () => this.toggle.click());
  }

  async expectOptions(names: string[]): Promise<void> {
    await expect(this.options).toHaveText(names);
  }

  /** Necesita el menu abierto. */
  async logout(): Promise<void> {
    await this.step('Cerrar sesion', () => this.root.getByRole('menuitem', { name: 'Logout' }).click());
  }
}
