import { test, expect } from '@sites/restful-booker/fixtures';
import { knownDefect } from '@core/knownDefect';
import { expectStatus, parseBody } from '@core/api';
import { BookingService } from '@sites/restful-booker/api/BookingService';
import { bookingIdsSchema, bookingSchema } from '@sites/restful-booker/api/models';
import { buildBooking } from '@sites/restful-booker/data/bookingFactory';

test.describe('API Booking', { tag: ['@api', '@regression'] }, () => {
  test(
    'crear una reserva la deja disponible',
    { tag: ['@smoke', '@critical'] },
    async ({ createBooking, anonymousBookings }) => {
      const data = buildBooking();
      const created = await createBooking(data);
      expect(created.booking).toEqual(data);

      const response = await anonymousBookings.get(created.bookingid);
      await expectStatus(response, 200);
      expect(await parseBody(response, bookingSchema)).toEqual(data);
    },
  );

  test('buscar por nombre devuelve solo la reserva coincidente', async ({
    createBooking,
    anonymousBookings,
  }) => {
    const { bookingid, booking } = await createBooking();
    await createBooking();

    const response = await anonymousBookings.find({
      firstname: booking.firstname,
      lastname: booking.lastname,
    });
    await expectStatus(response, 200);
    expect(await parseBody(response, bookingIdsSchema)).toEqual([{ bookingid }]);
  });

  test('PUT reemplaza la reserva completa', async ({ createBooking, bookings }) => {
    const { bookingid } = await createBooking();
    const replacement = buildBooking({ depositpaid: false, additionalneeds: 'Late checkout' });

    const response = await bookings.replace(bookingid, replacement);
    await expectStatus(response, 200);
    expect(await parseBody(response, bookingSchema)).toEqual(replacement);
    expect(await parseBody(await bookings.get(bookingid), bookingSchema)).toEqual(replacement);
  });

  test('PATCH cambia solo los campos enviados', async ({ createBooking, bookings }) => {
    const { bookingid, booking } = await createBooking();
    const changes = { totalprice: booking.totalprice + 1 };

    await expectStatus(await bookings.update(bookingid, changes), 200);
    expect(await parseBody(await bookings.get(bookingid), bookingSchema)).toEqual({ ...booking, ...changes });
  });

  test('DELETE elimina la reserva', { tag: '@critical' }, async ({ createBooking, bookings }) => {
    const { bookingid } = await createBooking();
    // La API responde 201 al borrar, no 204 (comportamiento documentado).
    await expectStatus(await bookings.delete(bookingid), 201);
    await expectStatus(await bookings.get(bookingid), 404);
  });
});

test.describe('API Booking: casos negativos', { tag: ['@api', '@regression', '@negative'] }, () => {
  const writes = {
    PUT: (service: BookingService, id: number) => service.replace(id, buildBooking()),
    PATCH: (service: BookingService, id: number) => service.update(id, { firstname: 'Intruso' }),
    DELETE: (service: BookingService, id: number) => service.delete(id),
  };
  const intruders = { 'sin token': undefined, 'con un token invalido': 'token-invalido' };
  for (const [access, token] of Object.entries(intruders)) {
    for (const [method, write] of Object.entries(writes)) {
      test(`${method} ${access} se rechaza y no altera la reserva`, async ({
        createBooking,
        anonymousBookings,
        request,
      }) => {
        const { bookingid, booking } = await createBooking();
        await expectStatus(await write(new BookingService(request, token), bookingid), 403);
        expect(await parseBody(await anonymousBookings.get(bookingid), bookingSchema)).toEqual(booking);
      });
    }
  }

  test('una reserva inexistente devuelve 404', async ({ anonymousBookings }) => {
    await expectStatus(await anonymousBookings.get(999_999_999), 404);
  });

  test('PUT con datos incompletos devuelve 400 y no altera la reserva', async ({
    createBooking,
    bookings,
  }) => {
    const { bookingid, booking } = await createBooking();
    await expectStatus(await bookings.replace(bookingid, { firstname: 'Solo' }), 400);
    expect(await parseBody(await bookings.get(bookingid), bookingSchema)).toEqual(booking);
  });

  test('crear con datos incompletos devuelve 400', async ({ anonymousBookings }) => {
    const response = await anonymousBookings.create({ firstname: 'Solo' });
    await knownDefect('la API responde 500 en lugar de 400', 'Received: 500', () =>
      expectStatus(response, 400),
    );
  });
});
