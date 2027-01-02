import { z } from 'zod';

export const productSchema = z.object({ id: z.number(), name: z.string(), price: z.number() });
export const orderSchema = z.object({ id: z.number(), total: z.number() });
