import { test, expect } from '@sites/orangehrm/fixtures';
import { buildEmployee } from '@sites/orangehrm/data/factories';
import type { LeaveListPage } from '@sites/orangehrm/pages/LeaveListPage';

type FilterCase = {
  caso: string;
  fill: (leaveList: LeaveListPage) => Promise<void>;
  expectErrors: (leaveList: LeaveListPage) => Promise<void>;
};

const cases: FilterCase[] = [
  {
    caso: 'fecha final anterior a la inicial',
    fill: async ({ fromDate, toDate }) => {
      await fromDate.setDate('2026-01-10');
      await toDate.setDate('2026-01-01');
    },
    expectErrors: ({ toDate }) => toDate.expectError('To date should be after from date'),
  },
  {
    caso: 'fechas vacias',
    fill: async ({ fromDate, toDate }) => {
      await fromDate.fill('');
      await toDate.fill('');
    },
    expectErrors: async ({ fromDate, toDate }) => {
      await fromDate.expectError('Required');
      await toDate.expectError('Required');
    },
  },
  {
    caso: 'fecha que no es una fecha',
    fill: ({ fromDate }) => fromDate.fill('abc'),
    expectErrors: async ({ fromDate }) =>
      fromDate.expectError(`Should be a valid date in ${await fromDate.format()} format`),
  },
  {
    caso: 'ningun estado',
    fill: ({ statuses }) => statuses.remove('Pending Approval'),
    expectErrors: ({ statuses }) => statuses.expectError('Required'),
  },
  {
    caso: 'empleado inexistente',
    fill: ({ employeeName }) => employeeName.search(buildEmployee().firstName),
    expectErrors: ({ employeeName }) => employeeName.expectError('Invalid'),
  },
];

test.describe('Filtros de Leave List', { tag: ['@regression', '@negative'] }, () => {
  for (const { caso, fill, expectErrors } of cases) {
    test(`no busca con ${caso}`, async ({ requestLog, leaveListPage }) => {
      const searches = () => requestLog.count('GET', '/leave/employees/leave-requests');
      await leaveListPage.open();
      const initial = searches();
      expect(initial, 'la carga inicial demuestra que el registro ve estas peticiones').toBeGreaterThan(0);

      await fill(leaveListPage);
      await leaveListPage.submit();
      await expectErrors(leaveListPage);
      // Los errores salen al escribir: volver a cargar da tiempo a ver una busqueda indebida.
      await leaveListPage.open();
      expect(searches(), 'solo las dos cargas de la pagina').toBe(initial * 2);
    });
  }
});
