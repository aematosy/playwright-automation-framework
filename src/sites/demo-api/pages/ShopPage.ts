import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class ShopPage extends BasePage {
  readonly path = 'shop';
  readonly cartStatus: Locator;
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.cartStatus = page.getByRole('status');
    this.readyLocator = page.getByRole('listitem').filter({ hasText: 'Product 50' });
  }

  async addToCart(product: string): Promise<void> {
    await this.click(this.page.getByRole('button', { name: `Add ${product} to cart` }), `agregar ${product}`);
  }
}
