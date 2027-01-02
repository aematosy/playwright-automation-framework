import { z } from 'zod';

export const bookingSchema = z.object({
  firstname: z.string(),
  lastname: z.string(),
  totalprice: z.number(),
  depositpaid: z.boolean(),
  bookingdates: z.object({ checkin: z.iso.date(), checkout: z.iso.date() }),
  additionalneeds: z.string().optional(),
});
export const createdBookingSchema = z.object({ bookingid: z.number().int(), booking: bookingSchema });
export const bookingIdsSchema = z.array(z.object({ bookingid: z.number().int() }));
export const tokenSchema = z.object({ token: z.string().min(1) });
export const authErrorSchema = z.object({ reason: z.string() });

export type Booking = z.infer<typeof bookingSchema>;
export type CreatedBooking = z.infer<typeof createdBookingSchema>;
