import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { HeaderComponent } from '../components/HeaderComponent';
import { Product } from '../types';

/** Detalle de un producto. La URL necesita su id: se llega desde el inventario o con `openById`. */
export class ProductPage extends BasePage {
  readonly path = '/inventory-item.html';
  protected readonly readyLocator: Locator;
  readonly header: HeaderComponent;
  private readonly name: Locator;
  private readonly price: Locator;
  private readonly addButton: Locator;
  private readonly removeButton: Locator;

  constructor(page: Page) {
    super(page);
    this.header = new HeaderComponent(page);
    this.name = page.getByTestId('inventory-item-name');
    this.price = page.getByTestId('inventory-item-price');
    this.addButton = page.getByRole('button', { name: 'Add to cart', exact: true });
    this.removeButton = page.getByRole('button', { name: 'Remove', exact: true });
    this.readyLocator = page.getByTestId('back-to-products');
  }

  async openById(id: number): Promise<void> {
    await this.step(`Abrir el detalle del producto con id ${id}`, async () => {
      await this.page.goto(`.${this.path}?id=${id}`);
      await this.waitUntilLoaded();
    });
  }

  async addToCart(): Promise<void> {
    await this.click(this.addButton, 'Add to cart');
  }

  async removeFromCart(): Promise<void> {
    await this.click(this.removeButton, 'Remove');
  }

  async backToProducts(): Promise<void> {
    await this.click(this.readyLocator, 'Back to products');
  }

  async goBackInBrowser(): Promise<void> {
    await this.step('Volver con el atras del navegador', async () => {
      await this.page.goBack();
    });
  }

  async expectNotInCart(): Promise<void> {
    await expect(this.addButton).toBeVisible();
    await expect(this.removeButton).toBeHidden();
  }

  /** La aplicacion muestra este texto en el lugar del nombre del producto. */
  async expectNotFound(): Promise<void> {
    await expect(this.name).toHaveText('ITEM NOT FOUND');
  }

  async expectProduct({ name, price }: Product): Promise<void> {
    await expect(this.name).toHaveText(name);
    await expect(this.price).toHaveText(`$${price.toFixed(2)}`);
  }
}
