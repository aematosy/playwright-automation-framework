import { Locator, Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

export class HeaderComponent extends BaseComponent {
  private readonly cartLink: Locator;
  private readonly menuButton: Locator;
  private readonly logoutLink: Locator;

  constructor(page: Page) {
    super(page, page.locator('#header_container'));
    this.cartLink = page.getByTestId('shopping-cart-link');
    this.menuButton = page.getByRole('button', { name: 'Open Menu' });
    this.logoutLink = page.getByTestId('logout-sidebar-link');
  }

  async openCart(): Promise<void> {
    await this.step('Abrir carrito', () => this.cartLink.click());
  }

  /** Mira el enlace y no el contador: con el carrito vacio el contador no existe, y buscarlo pasaria aunque cambie de nombre. */
  async expectCartCount(n: number): Promise<void> {
    await expect(this.cartLink).toHaveText(n === 0 ? '' : String(n));
  }

  async logout(): Promise<void> {
    await this.step('Cerrar sesion', async () => {
      await this.menuButton.click();
      await this.logoutLink.click();
    });
  }
}
