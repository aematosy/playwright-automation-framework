import { randomUUID } from 'node:crypto';
import { faker } from '@faker-js/faker';
import { Booking } from '../api/models';

/** Reserva valida. El apellido es unico para que ningun test encuentre datos de otro (la API es publica). */
export function buildBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    firstname: faker.person.firstName(),
    lastname: `QA-${randomUUID()}`,
    totalprice: faker.number.int({ min: 50, max: 900 }),
    depositpaid: true,
    bookingdates: { checkin: '2030-01-10', checkout: '2030-01-15' },
    additionalneeds: 'Breakfast',
    ...overrides,
  };
}
