import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

/** Favoritos de la cuenta. */
export class FavoritesPage extends BasePage {
  readonly path = '/account/favorites';
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.getByRole('heading', { name: 'Favorites', level: 1 });
  }

  async remove(productName: string): Promise<void> {
    // El boton no tiene nombre accesible.
    await this.click(this.cardOf(productName).getByTestId('delete'), `quitar "${productName}"`);
  }

  async expectProduct(productName: string): Promise<void> {
    await expect(this.cardOf(productName)).toBeVisible();
  }

  async expectNoProduct(productName: string): Promise<void> {
    await expect(this.cardOf(productName)).toHaveCount(0);
  }

  private cardOf(productName: string): Locator {
    return this.page
      .getByTestId(/^favorite-/)
      .filter({ has: this.page.getByRole('heading', { name: productName, exact: true }) });
  }
}
