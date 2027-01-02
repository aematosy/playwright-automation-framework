import { test, expect } from '@sites/orangehrm/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { invalidParamsSchema } from '@sites/orangehrm/api/models';
import { buildEmployee } from '@sites/orangehrm/data/factories';

test.describe('Alta de empleados', { tag: '@regression' }, () => {
  test.beforeEach(async ({ addEmployeePage }) => {
    await addEmployeePage.open();
  });

  test(
    'crear un empleado y encontrarlo por su Id',
    { tag: ['@smoke', '@critical', '@e2e'] },
    async ({ newEmployee, addEmployeePage, personalDetailsPage, employeeListPage }) => {
      const employee = newEmployee();
      await addEmployeePage.fillEmployee(employee);
      await addEmployeePage.form.save();
      await addEmployeePage.toast.expectMessage('Successfully Saved');
      await personalDetailsPage.expectUrl(/\/pim\/viewPersonalDetails\/empNumber\/\d+$/);

      await employeeListPage.open();
      await employeeListPage.searchById(employee.employeeId);
      await employeeListPage.table.expectSummary('(1) Record Found');
      await employeeListPage.expectEmployee(employee);
    },
  );

  test('nombre y apellido son obligatorios', { tag: '@negative' }, async ({ addEmployeePage }) => {
    await addEmployeePage.form.save();
    await addEmployeePage.firstName.expectError('Required');
    await addEmployeePage.lastName.expectError('Required');
    await addEmployeePage.middleName.expectNoError();
    await addEmployeePage.expectUrl(/\/pim\/addEmployee$/);
  });

  test('cada nombre admite 30 caracteres y rechaza 31', { tag: '@negative' }, async ({ addEmployeePage }) => {
    for (const field of ['firstName', 'middleName', 'lastName'] as const) {
      await test.step(field, async () => {
        await addEmployeePage[field].fill('Q'.repeat(31));
        await addEmployeePage[field].expectError('Should not exceed 30 characters');
        await addEmployeePage[field].fill('Q'.repeat(30));
        await addEmployeePage[field].expectNoError();
      });
    }
  });

  test('el Id admite 10 caracteres y rechaza 11', { tag: '@negative' }, async ({ addEmployeePage }) => {
    const { employeeId } = buildEmployee();
    await addEmployeePage.employeeId.fill(`${employeeId}00`);
    await addEmployeePage.employeeId.expectError('Should not exceed 10 characters');
    await addEmployeePage.employeeId.fill(`${employeeId}0`);
    await addEmployeePage.employeeId.expectNoError();
  });

  test(
    'no se puede repetir el Id de otro empleado',
    { tag: '@negative' },
    async ({ createEmployee, newEmployee, employees, addEmployeePage }) => {
      const { employeeId } = await createEmployee();
      // Con newEmployee tambien se borra si la aplicacion lo aceptara por error.
      const repeated = newEmployee({ employeeId });
      await addEmployeePage.fillEmployee(repeated);
      await addEmployeePage.employeeId.expectError('Employee Id already exists');

      const response = await employees.create(repeated);
      await expectStatus(response, 422);
      const { error } = await parseBody(response, invalidParamsSchema);
      expect(error.data.invalidParamKeys).toEqual(['employeeId']);
    },
  );
});

test.describe('Gestion de empleados', { tag: '@regression' }, () => {
  test('los datos personales editados se conservan', async ({
    page,
    createEmployee,
    personalDetailsPage,
  }) => {
    const { empNumber, firstName, lastName } = await createEmployee();
    await personalDetailsPage.openFor(empNumber);
    await personalDetailsPage.middleName.fill('Editado');
    await personalDetailsPage.nationality.choose('Peruvian');
    await personalDetailsPage.form.save();
    await personalDetailsPage.toast.expectMessage('Successfully Updated');

    await page.reload();
    await personalDetailsPage.waitUntilLoaded();
    await personalDetailsPage.firstName.expectValue(firstName);
    await personalDetailsPage.middleName.expectValue('Editado');
    await personalDetailsPage.lastName.expectValue(lastName);
    await personalDetailsPage.nationality.expectSelected('Peruvian');
  });

  test(
    'cancelar y confirmar el borrado',
    { tag: '@critical' },
    async ({ createEmployee, employeeListPage }) => {
      const employee = await createEmployee();
      const { table, deleteDialog, toast } = employeeListPage;
      await employeeListPage.open();
      await employeeListPage.searchById(employee.employeeId);

      await table.delete(employee.employeeId);
      await deleteDialog.expectOpen();
      await deleteDialog.cancel();
      // Busca otra vez para comprobar el servidor y no solo la fila ya pintada.
      await employeeListPage.searchById(employee.employeeId);
      await employeeListPage.expectEmployee(employee);

      await table.delete(employee.employeeId);
      await deleteDialog.confirm();
      await toast.expectMessage('Successfully Deleted');
      await table.expectSummary('No Records Found');
    },
  );

  test('ordenar por nombre y borrar varios a la vez', async ({ createEmployee, employeeListPage }) => {
    const { firstName: prefix } = buildEmployee();
    const [a, b, c] = ['A', 'B', 'C'].map((letter) => `${prefix}${letter}`);
    for (const firstName of [b, c, a]) await createEmployee({ firstName });
    const { table, deleteDialog, toast } = employeeListPage;
    await employeeListPage.open();
    await employeeListPage.searchByName(prefix);

    await employeeListPage.sortByFirstName('Descending');
    await table.expectRowsInOrder([c, b, a]);
    await employeeListPage.sortByFirstName('Ascending');
    await table.expectRowsInOrder([a, b, c]);

    await table.select(a);
    await table.select(c);
    await table.expectSummary('(2) Records Selected');
    await employeeListPage.deleteSelected();
    await deleteDialog.confirm();
    await toast.expectMessage('Successfully Deleted');
    await table.expectSummary('(1) Record Found');
    await table.expectRowsInOrder([b]);
  });
});
