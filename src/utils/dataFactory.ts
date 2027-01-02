import { faker } from '@faker-js/faker';
import fs from 'node:fs';
import path from 'node:path';

export interface PersonData {
  firstName: string;
  lastName: string;
  postalCode: string;
  email: string;
}

export const DataFactory = {
  person(overrides: Partial<PersonData> = {}): PersonData {
    return {
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      postalCode: faker.location.zipCode(),
      email: faker.internet.email(),
      ...overrides,
    };
  },
};

/** Lee un JSON de datos de un sitio: src/sites/<site>/data/<name>.json */
export function loadSiteData<T>(site: string, name: string): T {
  const file = path.resolve(__dirname, '../sites', site, 'data', `${name}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf-8')) as T;
}
