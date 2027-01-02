import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { HeaderComponent } from '../components/HeaderComponent';

export class CartPage extends BasePage {
  readonly path = '/cart.html';
  protected readonly readyLocator: Locator;
  readonly header: HeaderComponent;
  private readonly items: Locator;
  private readonly checkoutBtn: Locator;

  constructor(page: Page) {
    super(page);
    this.header = new HeaderComponent(page);
    this.items = page.getByTestId('inventory-item');
    this.checkoutBtn = page.getByRole('button', { name: 'Checkout', exact: true });
    this.readyLocator = page.getByTestId('cart-list');
  }

  async expectItems(names: string[]): Promise<void> {
    await expect(this.page.getByTestId('inventory-item-name')).toHaveText(names);
  }

  async remove(name: string): Promise<void> {
    await this.step(`Quitar "${name}" del carrito`, () =>
      this.items
        .filter({ has: this.page.getByText(name, { exact: true }) })
        .getByRole('button', { name: 'Remove' })
        .click(),
    );
  }

  async checkout(): Promise<void> {
    await this.click(this.checkoutBtn, 'Checkout');
  }
}
