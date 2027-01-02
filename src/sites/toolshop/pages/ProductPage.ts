import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { ToastComponent } from '../components/ToastComponent';

/** Detalle de un producto o de un alquiler. */
export class ProductPage extends BasePage {
  readonly path = '/product';
  protected readonly readyLocator: Locator;
  readonly toast: ToastComponent;
  private readonly quantity: Locator;
  private readonly addButton: Locator;
  private readonly favoriteButton: Locator;

  constructor(page: Page) {
    super(page);
    this.toast = new ToastComponent(page);
    this.quantity = page.getByRole('spinbutton', { name: 'Quantity', exact: true });
    this.addButton = page.getByRole('button', { name: 'Add to cart' });
    this.favoriteButton = page.getByRole('button', { name: 'Add to favourites' });
    this.readyLocator = this.addButton;
  }

  async openFor(productId: string): Promise<void> {
    await this.step(`Abrir el producto ${productId}`, async () => {
      await this.page.goto(`.${this.path}/${productId}`);
      await this.waitUntilLoaded();
    });
  }

  /** Solo en productos de venta: un alquiler elige las horas con otro control y empieza en 1. */
  async setQuantity(quantity: number): Promise<void> {
    await this.fill(this.quantity, String(quantity), 'cantidad');
  }

  async addToCart(): Promise<void> {
    await this.click(this.addButton, 'Add to cart');
  }

  async addToFavorites(): Promise<void> {
    await this.click(this.favoriteButton, 'Add to favourites');
  }
}
