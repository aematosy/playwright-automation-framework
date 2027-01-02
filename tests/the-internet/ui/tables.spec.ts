import { test } from '@sites/the-internet/fixtures';

const rows = [
  { lastName: 'Smith', email: 'jsmith@gmail.com', due: '$50.00' },
  { lastName: 'Bach', email: 'fbach@yahoo.com', due: '$51.00' },
  { lastName: 'Doe', email: 'jdoe@hotmail.com', due: '$100.00' },
  { lastName: 'Conway', email: 'tconway@earthlink.net', due: '$50.00' },
];

test.describe('Tablas', { tag: '@regression' }, () => {
  test('ordenar por importe en ambos sentidos sin mezclar las filas', async ({ tablesPage }) => {
    await tablesPage.open();
    await tablesPage.sortByDue();
    await tablesPage.expectDuesInOrder(['$50.00', '$50.00', '$51.00', '$100.00']);
    for (const { lastName, ...row } of rows) await tablesPage.expectRow(lastName, row);
    await tablesPage.sortByDue();
    await tablesPage.expectDuesInOrder(['$100.00', '$51.00', '$50.00', '$50.00']);
    for (const { lastName, ...row } of rows) await tablesPage.expectRow(lastName, row);
  });
});
