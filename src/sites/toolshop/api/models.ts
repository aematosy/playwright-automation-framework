import { z } from 'zod';

/** `expires_in` va en segundos. */
export const tokenSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal('bearer'),
  expires_in: z.number().int().positive(),
});
/** Emision y caducidad que lleva dentro el token, en segundos. */
export const tokenTimesSchema = z.object({ iat: z.number(), exp: z.number() });
export const customerSchema = z.object({
  id: z.string().min(1),
  first_name: z.string(),
  last_name: z.string(),
  email: z.email(),
});
const groupSchema = z.object({ id: z.string().min(1), name: z.string().min(1) });
export const productSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: z.number(),
  in_stock: z.boolean(),
  is_rental: z.boolean(),
  /** Su precio cambia segun la ubicacion. */
  is_location_offer: z.boolean(),
  /** La tienda le aplica un descuento propio. */
  is_eco_friendly: z.boolean(),
  category: groupSchema,
  brand: groupSchema,
});
export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    current_page: z.number().int(),
    last_page: z.number().int(),
    per_page: z.number().int(),
    total: z.number().int(),
    data: z.array(item),
  });
export const createdCartSchema = z.object({ id: z.string().min(1) });
export const cartSchema = z.object({
  id: z.string().min(1),
  additional_discount_percentage: z.number().nullable(),
  cart_items: z.array(
    z.object({
      quantity: z.number().int().positive(),
      product: productSchema.pick({ id: true, name: true, price: true }),
    }),
  ),
});
export const addressSchema = z.object({
  street: z.string().min(1),
  house_number: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(1),
  country: z.string().length(2),
  postcode: z.string().min(1),
});
export const createdInvoiceSchema = z.object({ id: z.string().min(1), invoice_number: z.string().min(1) });
export const invoiceSchema = createdInvoiceSchema.extend({ subtotal: z.number(), total: z.number() });
/** Lo justo para reconocer una factura al buscarla: las mal creadas no tienen total. */
export const foundInvoiceSchema = z.object({ id: z.string().min(1), billing_street: z.string() });
export const favoriteListSchema = z.array(z.object({ id: z.string().min(1), product_id: z.string().min(1) }));

export type Customer = z.infer<typeof customerSchema>;
export type Product = z.infer<typeof productSchema>;
export type Cart = z.infer<typeof cartSchema>;
export type Address = z.infer<typeof addressSchema>;
