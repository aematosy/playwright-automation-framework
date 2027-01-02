import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import type { Product } from '../api/models';
import type { Amounts } from '../data/orders';

type InvoiceLine = Pick<Product, 'name' | 'is_rental' | 'price'> & { quantity: number; total: string };

/** Detalle de una factura del cliente. Los importes llevan un espacio: "$ 12.01". */
export class InvoicePage extends BasePage {
  readonly path = '/account/invoices';
  protected readonly readyLocator: Locator;
  private readonly invoiceNumber: Locator;
  private readonly amounts: Record<keyof Amounts, Locator>;

  constructor(page: Page) {
    super(page);
    this.invoiceNumber = page.getByRole('textbox', { name: 'Invoice Number' });
    this.readyLocator = this.invoiceNumber;
    // Por id: los tres comparten data-test y sus etiquetas apuntan al campo equivocado.
    this.amounts = {
      subtotal: page.locator('#subtotal'),
      discount: page.locator('#additional_discount_percentage'),
      total: page.locator('#total'),
    };
  }

  async openFor(invoiceId: string): Promise<void> {
    await this.step(`Abrir la factura ${invoiceId}`, async () => {
      await this.page.goto(`.${this.path}/${invoiceId}`);
      await this.waitUntilLoaded();
    });
  }

  async expectNumber(invoiceNumber: string): Promise<void> {
    await expect(this.invoiceNumber).toHaveValue(invoiceNumber);
  }

  /** Comprueba un dato de la direccion o del pago por el nombre de su campo. */
  async expectField(
    name: 'Street' | 'Postal code' | 'City' | 'State' | 'Country' | 'Payment Method',
    value: string,
  ): Promise<void> {
    await expect(this.page.getByRole('textbox', { name, exact: true })).toHaveValue(value);
  }

  async expectLine({ name, is_rental, quantity, price, total }: InvoiceLine): Promise<void> {
    const product = is_rental ? `${name} (Item for rent, price per hour)` : name;
    const row = `${quantity} ${product} $${price.toFixed(2)} $${total}`;
    await expect(this.page.getByRole('row', { name: row, exact: true })).toBeVisible();
  }

  async expectAmounts({ subtotal, discount, total }: Amounts): Promise<void> {
    await expect(this.amounts.subtotal).toHaveValue(`$ ${subtotal}`);
    await expect(this.amounts.discount).toHaveValue(`$ ${discount}`);
    await expect(this.amounts.total).toHaveValue(`$ ${total}`);
  }
}
