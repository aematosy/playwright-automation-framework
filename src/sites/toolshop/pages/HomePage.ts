import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class HomePage extends BasePage {
  readonly path = '/';
  protected readonly readyLocator: Locator;
  private readonly productNames: Locator;
  private readonly productPrices: Locator;
  private readonly sort: Locator;

  constructor(page: Page) {
    super(page);
    // El buscador no sirve: en un movil esta plegado.
    this.readyLocator = page.getByRole('img', { name: 'Banner' });
    this.productNames = page.getByTestId('product-name');
    this.productPrices = page.getByTestId('product-price');
    this.sort = page.getByRole('combobox', { name: 'sort' });
  }

  /** Mientras carga, la pagina muestra tarjetas vacias sin estos elementos. */
  async expectCatalog(): Promise<void> {
    await expect(this.productNames, 'El catalogo no muestra productos').not.toHaveCount(0);
    const count = await this.productNames.count();
    await expect(this.productPrices).toHaveText(Array.from({ length: count }, () => /^\$\d+\.\d{2}$/));
  }

  async sortBy(option: 'Price (Low - High)' | 'Price (High - Low)'): Promise<void> {
    await this.selectOption(this.sort, option, 'orden');
  }

  async filterByCategory(name: string): Promise<void> {
    await this.step(`Filtrar por la categoria "${name}"`, () =>
      this.page.getByRole('checkbox', { name, exact: true }).check(),
    );
  }

  async expectProducts(names: string[]): Promise<void> {
    await expect(this.productNames).toHaveText(names);
  }

  /** Espera a que la web dibuje lo que ya recibio: dos fotogramas, el que esta en curso y el siguiente. */
  async waitUntilPainted(): Promise<void> {
    await this.page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  }
}
