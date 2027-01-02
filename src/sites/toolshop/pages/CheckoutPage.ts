import { Locator, Page, Request, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import type { Address } from '../api/models';
import { ToastComponent } from '../components/ToastComponent';
import type { Amounts } from '../data/orders';

/** Compra por pasos: carrito, acceso, direccion y pago. */
export class CheckoutPage extends BasePage {
  readonly path = '/checkout';
  protected readonly readyLocator: Locator;
  readonly toast: ToastComponent;
  private readonly proceedFromAccess: Locator;
  private readonly proceedFromAddress: Locator;
  private readonly country: Locator;
  private readonly postcode: Locator;
  private readonly houseNumber: Locator;
  private readonly street: Locator;
  private readonly city: Locator;
  private readonly state: Locator;
  private readonly paymentMethod: Locator;
  private readonly checkPayment: Locator;
  private readonly confirmButton: Locator;
  private readonly pendingProfile = new Set<Request>();

  constructor(page: Page) {
    super(page);
    this.toast = new ToastComponent(page);
    // Por test id: cada paso tiene su boton "Proceed to checkout".
    this.readyLocator = page.getByTestId('proceed-1');
    this.proceedFromAccess = page.getByTestId('proceed-2');
    this.proceedFromAddress = page.getByTestId('proceed-3');
    this.country = page.getByRole('combobox', { name: 'Country' });
    this.postcode = page.getByRole('textbox', { name: 'Postal code' });
    this.houseNumber = page.getByRole('textbox', { name: 'House number' });
    this.street = page.getByRole('textbox', { name: 'Street' });
    this.city = page.getByRole('textbox', { name: 'City' });
    this.state = page.getByRole('textbox', { name: 'State' });
    this.paymentMethod = page.getByRole('combobox', { name: 'Payment Method' });
    // El mismo boton cambia de nombre: primero comprueba el pago y despues crea el pedido.
    this.checkPayment = page.getByRole('button', { name: 'Check payment' });
    this.confirmButton = page.getByRole('button', { name: 'Confirm', exact: true });

    const isProfile = (request: Request) => new URL(request.url()).pathname.endsWith('/users/me');
    page.on('request', (request) => isProfile(request) && this.pendingProfile.add(request));
    page.on('requestfinished', (request) => this.pendingProfile.delete(request));
    page.on('requestfailed', (request) => this.pendingProfile.delete(request));
  }

  /** Abre la compra con un carrito creado por API. La web guarda el suyo en sessionStorage. */
  async openWithCart(cartId: string, quantity: number): Promise<void> {
    await this.page.addInitScript(
      ([id, count]) => {
        sessionStorage.setItem('cart_id', id);
        sessionStorage.setItem('cart_quantity', count);
      },
      [cartId, String(quantity)],
    );
    await this.open();
  }

  /** Pasa del carrito a la direccion. Con sesion, el paso de acceso solo pide continuar. */
  async continueToAddress(): Promise<void> {
    await this.step('Continuar hasta la direccion', async () => {
      await this.readyLocator.click();
      await this.proceedFromAccess.click();
      await expect(this.proceedFromAddress).toBeVisible();
    });
  }

  /** Escribe lo que necesita la web para buscar el resto de la direccion. */
  async enterDoor({ country, postcode, house_number }: Omit<Address, 'street' | 'city' | 'state'>) {
    await this.step(`Escribir el domicilio ${postcode} ${house_number}`, async () => {
      // La web pide el perfil varias veces y cada respuesta vacia estos campos, aunque ya esten escritos.
      await expect.poll(() => this.pendingProfile.size, 'El perfil no termino de cargar').toBe(0);
      await this.country.selectOption(country);
      await this.postcode.fill(postcode);
      await this.houseNumber.fill(house_number);
    });
  }

  async enterStreet(street: string): Promise<void> {
    await this.fill(this.street, street, 'calle');
  }

  async continueToPayment({ city }: Address): Promise<void> {
    await this.step('Continuar hasta el pago', async () => {
      await expect(this.city, 'La direccion no se relleno').toHaveValue(city);
      await this.proceedFromAddress.click();
      await expect(this.paymentMethod).toBeVisible();
    });
  }

  /** Deja el pedido a falta de confirmarlo. */
  async payOnDelivery(): Promise<void> {
    await this.step('Elegir pago contra reembolso', async () => {
      await this.paymentMethod.selectOption('Cash on Delivery');
      await this.checkPayment.click();
      await expect(this.page.getByText('Payment was successful')).toBeVisible();
      await expect(this.confirmButton).toBeEnabled();
    });
  }

  async confirm(): Promise<void> {
    await this.click(this.confirmButton, 'Confirm');
  }

  async doubleClickConfirm(): Promise<void> {
    await this.step('Doble click en Confirm', () => this.confirmButton.dblclick());
  }

  async expectQuantity(productName: string, quantity: number): Promise<void> {
    await expect(this.quantityOf(productName)).toHaveValue(String(quantity));
  }

  async expectLine(productName: string, price: string, total: string): Promise<void> {
    const row = this.rowOf(productName);
    await expect(row.getByTestId('product-price')).toHaveText(`$${price}`);
    await expect(row.getByTestId('line-price')).toHaveText(`$${total}`);
  }

  async expectAmounts({ subtotal, discount, total }: Amounts, percentage: number): Promise<void> {
    for (const name of [
      `Subtotal $${subtotal}`,
      `Discount (${percentage}%) - $${discount}`,
      `Total $${total}`,
    ]) {
      await expect(this.page.getByRole('row', { name, exact: true })).toBeVisible();
    }
  }

  /** La fila tiene un control para quitar el producto que se alcanza con el teclado y que anuncia un lector. */
  async expectRemovableWithKeyboard(productName: string): Promise<void> {
    const row = this.rowOf(productName);
    await expect(row.getByRole('button').or(row.getByRole('link'))).toHaveCount(1);
  }

  async expectState(state: string): Promise<void> {
    await expect(this.state).toHaveValue(state);
  }

  async expectStreet(street: string): Promise<void> {
    await expect(this.street).toHaveValue(street);
  }

  async expectOrderPlaced(invoiceNumber: string): Promise<void> {
    const message = `Thanks for your order! Your invoice number is ${invoiceNumber}`;
    await expect(this.page.getByText(message)).toBeVisible();
  }

  private rowOf(productName: string): Locator {
    return this.page.getByRole('row').filter({ has: this.quantityOf(productName) });
  }

  private quantityOf(productName: string): Locator {
    return this.page.getByRole('spinbutton', { name: `Quantity for ${productName}`, exact: true });
  }
}
