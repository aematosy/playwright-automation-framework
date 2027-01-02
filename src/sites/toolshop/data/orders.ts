import { randomUUID } from 'node:crypto';
import type { Address } from '../api/models';

/** Domicilio de los pedidos. El resto de la direccion se pide a la API, que rechaza las que no conoce. */
export const DOOR = { country: 'NL', postcode: '1012AB', house_number: '10' };

/** Calle inventada y unica: sirve para buscar solo lo que creo el test. */
export const buildStreet = () => `Calle QA ${randomUUID()}`;

/** Pedido contra reembolso. */
export const buildOrder = (cartId: string, { city, state, country, postcode }: Address) => ({
  billing_street: buildStreet(),
  billing_city: city,
  billing_state: state,
  billing_country: country,
  billing_postal_code: postcode,
  payment_method: 'cash-on-delivery',
  payment_details: {},
  cart_id: cartId,
});
export type Order = ReturnType<typeof buildOrder>;

/** Importes de un pedido, con dos decimales. Se calculan en centimos para no arrastrar errores de redondeo. */
export function amountsOf(lines: { price: number; quantity: number }[], discountPercentage = 0) {
  const cents = lines.reduce((sum, { price, quantity }) => sum + Math.round(price * 100) * quantity, 0);
  const percent = (value: number) => (Math.round((cents * value) / 100) / 100).toFixed(2);
  return {
    subtotal: percent(100),
    discount: percent(discountPercentage),
    total: percent(100 - discountPercentage),
  };
}
export type Amounts = ReturnType<typeof amountsOf>;
