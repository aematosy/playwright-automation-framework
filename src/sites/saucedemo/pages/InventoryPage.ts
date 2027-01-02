import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { HeaderComponent } from '../components/HeaderComponent';
import { Product, SortOption } from '../types';

const formatPrice = (price: number): string => `$${price.toFixed(2)}`;

export class InventoryPage extends BasePage {
  readonly path = '/inventory.html';
  protected readonly readyLocator: Locator;
  readonly header: HeaderComponent;
  private readonly items: Locator;
  private readonly names: Locator;
  private readonly prices: Locator;
  private readonly sort: Locator;

  constructor(page: Page) {
    super(page);
    this.header = new HeaderComponent(page);
    this.items = page.getByTestId('inventory-item');
    this.names = page.getByTestId('inventory-item-name');
    this.prices = page.getByTestId('inventory-item-price');
    this.sort = page.getByRole('combobox');
    this.readyLocator = page.getByTestId('inventory-list');
  }

  /** Nombre exacto: la descripcion de un producto puede mencionar a otro. */
  private card(name: string): Locator {
    return this.items.filter({ has: this.page.getByText(name, { exact: true }) });
  }

  async openProduct(name: string): Promise<void> {
    await this.step(`Abrir el detalle de "${name}"`, () =>
      this.card(name).getByText(name, { exact: true }).click(),
    );
  }

  async addToCart(name: string): Promise<void> {
    await this.step(`Agregar "${name}" al carrito`, () =>
      this.card(name).getByRole('button', { name: 'Add to cart' }).click(),
    );
  }

  async removeFromCart(name: string): Promise<void> {
    await this.step(`Quitar "${name}" del carrito`, () =>
      this.card(name).getByRole('button', { name: 'Remove' }).click(),
    );
  }

  async addMany(names: string[]): Promise<void> {
    for (const n of names) await this.addToCart(n);
  }

  async sortBy(option: SortOption): Promise<void> {
    await this.selectOption(this.sort, option, 'orden');
  }

  async productNames(): Promise<string[]> {
    return this.texts(this.names);
  }

  /** Comprueba los nombres en el orden mostrado, con reintento. */
  async expectNamesInOrder(names: string[]): Promise<void> {
    await expect(this.names).toHaveText(names);
  }

  /** Comprueba los precios en el orden mostrado, con reintento. */
  async expectPricesInOrder(prices: number[]): Promise<void> {
    await expect(this.prices).toHaveText(prices.map(formatPrice));
  }

  async expectPrice({ name, price }: Product): Promise<void> {
    await expect
      .soft(this.card(name).getByTestId('inventory-item-price'), `precio de ${name}`)
      .toHaveText(formatPrice(price));
  }

  /** Mira el archivo: con una foto equivocada, el texto alternativo sigue siendo el del producto. */
  async expectPhoto({ name, photo }: Product): Promise<void> {
    const image = this.card(name).getByAltText(name, { exact: true });
    await expect.soft(image, `foto de ${name}`).toHaveAttribute('src', new RegExp(`/${photo}-[^/]*$`));
    await expect.soft(image, `la foto de ${name} no se ve`).toBeVisible();
    await expect.soft(image, `la foto de ${name} no cargo`).not.toHaveJSProperty('naturalWidth', 0);
  }

  /** Todos los productos muestran "Add to cart" menos los de `inCart`, que muestran "Remove". No mira el orden. */
  async expectOnlyInCart(inCart: Product[], catalog: Product[]): Promise<void> {
    const added = inCart.map((p) => p.name);
    for (const { name } of catalog) {
      // La imagen y el nombre del producto tambien tienen rol de boton.
      const cartButton = this.card(name).getByRole('button', { name: /^(Add to cart|Remove)$/ });
      await expect
        .soft(cartButton, `boton de carrito de ${name}`)
        .toHaveText(added.includes(name) ? 'Remove' : 'Add to cart');
    }
  }

  async expectProductCount(n: number): Promise<void> {
    await expect(this.items).toHaveCount(n);
  }
}
