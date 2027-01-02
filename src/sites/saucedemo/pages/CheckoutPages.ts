import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { PersonData } from '@utils/dataFactory';

export class CheckoutInfoPage extends BasePage {
  readonly path = '/checkout-step-one.html';
  protected readonly readyLocator: Locator;
  private readonly first: Locator;
  private readonly last: Locator;
  private readonly zip: Locator;
  private readonly continueBtn: Locator;
  private readonly error: Locator;

  constructor(page: Page) {
    super(page);
    this.first = page.getByRole('textbox', { name: 'First Name' });
    this.last = page.getByRole('textbox', { name: 'Last Name' });
    this.zip = page.getByRole('textbox', { name: 'Zip/Postal Code' });
    this.continueBtn = page.getByRole('button', { name: 'Continue', exact: true });
    this.error = page.getByTestId('error');
    this.readyLocator = this.continueBtn;
  }

  async fillInfo(p: Pick<PersonData, 'firstName' | 'lastName' | 'postalCode'>): Promise<void> {
    await this.step('Completar datos de envio', async () => {
      await this.fill(this.first, p.firstName, 'nombre');
      await this.fill(this.last, p.lastName, 'apellido');
      await this.fill(this.zip, p.postalCode, 'codigo postal');
    });
  }

  async continue(): Promise<void> {
    await this.click(this.continueBtn, 'Continue');
  }

  async expectError(message: string | RegExp): Promise<void> {
    await expect(this.error).toBeVisible();
    await expect(this.error).toContainText(message);
  }
}

export class CheckoutOverviewPage extends BasePage {
  readonly path = '/checkout-step-two.html';
  protected readonly readyLocator: Locator;
  private readonly finishBtn: Locator;

  constructor(page: Page) {
    super(page);
    this.finishBtn = page.getByRole('button', { name: 'Finish' });
    this.readyLocator = this.finishBtn;
  }

  private async money(testId: string): Promise<number> {
    const t = await this.textOf(this.page.getByTestId(testId));
    return Number(t.replace(/[^0-9.]/g, ''));
  }

  subtotal = () => this.money('subtotal-label');
  tax = () => this.money('tax-label');
  total = () => this.money('total-label');

  async finish(): Promise<void> {
    await this.click(this.finishBtn, 'Finish');
  }
}

export class CheckoutCompletePage extends BasePage {
  readonly path = '/checkout-complete.html';
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.readyLocator = page.getByTestId('complete-header');
  }

  async expectOrderConfirmed(): Promise<void> {
    await expect(this.readyLocator).toHaveText('Thank you for your order!');
  }

  async backHome(): Promise<void> {
    await this.click(this.page.getByRole('button', { name: 'Back Home' }), 'Back Home');
  }
}
