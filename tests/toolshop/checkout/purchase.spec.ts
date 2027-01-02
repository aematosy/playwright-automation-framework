import { test } from '@sites/toolshop/fixtures';
import { createdInvoiceSchema } from '@sites/toolshop/api/models';
import { DOOR, amountsOf } from '@sites/toolshop/data/orders';

const DISCOUNT = 15;

test.describe('Compra', { tag: ['@shop', '@e2e', '@regression'] }, () => {
  test(
    'el cliente compra contra reembolso y la factura coincide con el carrito',
    { tag: ['@smoke', '@critical'] },
    async ({ page, productForSale, rental, address, productPage, checkoutPage, invoicePage }) => {
      const lines = [
        { ...productForSale, quantity: 2 },
        { ...rental, quantity: 1 },
      ].map((line) => ({ ...line, total: amountsOf([line]).total }));
      const amounts = amountsOf(lines, DISCOUNT);

      await test.step('Agregar un producto y un alquiler', async () => {
        await productPage.openFor(productForSale.id);
        await productPage.setQuantity(2);
        await productPage.addToCart();
        await productPage.toast.expectMessage('Product added to shopping cart.');
        await productPage.openFor(rental.id);
        await productPage.addToCart();
        await productPage.toast.expectMessage('Product added to shopping cart.');
      });

      await test.step('Comprobar el carrito', async () => {
        await checkoutPage.open();
        for (const { name, price, quantity, total } of lines) {
          await checkoutPage.expectQuantity(name, quantity);
          await checkoutPage.expectLine(name, price.toFixed(2), total);
        }
        await checkoutPage.expectAmounts(amounts, DISCOUNT);
      });

      const invoice = await test.step('Comprar contra reembolso', async () => {
        await checkoutPage.continueToAddress();
        await checkoutPage.enterDoor(DOOR);
        await checkoutPage.continueToPayment(address);
        await checkoutPage.payOnDelivery();
        const created = page.waitForResponse(
          (r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/invoices'),
        );
        await checkoutPage.confirm();
        return createdInvoiceSchema.parse(await (await created).json());
      });

      await checkoutPage.expectOrderPlaced(invoice.invoice_number);

      await test.step('Comprobar la factura', async () => {
        // Por id: el numero de factura puede repetirse.
        await invoicePage.openFor(invoice.id);
        await invoicePage.expectNumber(invoice.invoice_number);
        for (const line of lines) await invoicePage.expectLine(line);
        await invoicePage.expectAmounts(amounts);
        await invoicePage.expectField('Street', address.street);
        await invoicePage.expectField('Postal code', address.postcode);
        await invoicePage.expectField('City', address.city);
        await invoicePage.expectField('State', address.state);
        await invoicePage.expectField('Country', address.country);
        await invoicePage.expectField('Payment Method', 'Cash on Delivery');
      });
    },
  );
});
