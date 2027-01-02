import { test as base, expect } from '@core/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { appCredentials } from '@core/env';
import { AuthService } from './api/AuthService';
import { BookingService } from './api/BookingService';
import { Booking, CreatedBooking, createdBookingSchema, tokenSchema } from './api/models';
import { buildBooking } from './data/bookingFactory';

type BookerFixtures = {
  auth: AuthService;
  /** Servicio con token valido. */
  bookings: BookingService;
  /** Servicio sin token. */
  anonymousBookings: BookingService;
  /** Crea una reserva y la borra al terminar el test, pase o falle. */
  createBooking: (overrides?: Partial<Booking>) => Promise<CreatedBooking>;
};

type BookerWorkerFixtures = { token: string };

export const test = base.extend<BookerFixtures, BookerWorkerFixtures>({
  // Un solo login por worker.
  token: [
    async ({ playwright }, use, { project }) => {
      const { baseURL, ignoreHTTPSErrors } = project.use;
      const request = await playwright.request.newContext({ baseURL, ignoreHTTPSErrors });
      const response = await new AuthService(request).createToken(appCredentials());
      const { token } = await parseBody(response, tokenSchema);
      await request.dispose();
      await use(token);
    },
    { scope: 'worker' },
  ],
  auth: ({ request }, use) => use(new AuthService(request)),
  bookings: ({ request, token }, use) => use(new BookingService(request, token)),
  anonymousBookings: ({ request }, use) => use(new BookingService(request)),
  createBooking: async ({ bookings }, use) => {
    const ids: number[] = [];
    await use(async (overrides) => {
      const response = await bookings.create(buildBooking(overrides));
      await expectStatus(response, 200);
      const created = await parseBody(response, createdBookingSchema);
      ids.push(created.bookingid);
      return created;
    });
    for (const id of ids) {
      // El propio test puede haberla borrado.
      if ((await bookings.get(id)).status() === 404) continue;
      await expectStatus(await bookings.delete(id), 201);
    }
  },
});

export { expect };
