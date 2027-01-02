import { expectStatus, parseBody } from '@core/api';
import { Fault, holdRequests, simulateFault } from '@core/faults';
import type { RequestMatch } from '@core/faults';
import { knownDefect } from '@core/knownDefect';
import { test, expect } from '@sites/orangehrm/fixtures';
import { dataOf, employeeSchema, listOf } from '@sites/orangehrm/api/models';

const LIST: RequestMatch = { method: 'GET', path: '/api/v2/pim/employees', query: 'offset' };
const CREATE: RequestMatch = { method: 'POST', path: '/api/v2/pim/employees' };
const SERVER_ERROR = { status: 500, body: { error: { status: 500, message: 'Fallo simulado' } } };

const faults: { caso: string; fault: Fault; message: string }[] = [
  { caso: 'el servidor responde 500', fault: SERVER_ERROR, message: 'Fallo simulado' },
  { caso: 'no hay red', fault: 'sin-red', message: 'Unexpected Error!' },
];

// Los fallos simulados no llegan a la demo. Con la sesion caducada las peticiones llegan y se rechazan;
// el empleado que se edita se crea por API y se borra al terminar.
test.describe('Fallos del servidor', { tag: ['@regression', '@negative'] }, () => {
  for (const { caso, fault, message } of faults) {
    test(`buscar cuando ${caso}: avisa y conserva los resultados`, async ({ page, employeeListPage }) => {
      await employeeListPage.open();
      const before = await employeeListPage.table.summaryText();
      const { hits } = await simulateFault(page, LIST, fault);
      await employeeListPage.submit();
      await employeeListPage.toast.expectMessage(message);
      await employeeListPage.table.expectLoaded();
      await employeeListPage.table.expectSummary(before);
      expect(hits()).toBe(1);
    });

    test(`guardar cuando ${caso}: avisa y conserva lo escrito`, async ({
      page,
      addEmployeePage,
      newEmployee,
    }) => {
      const employee = newEmployee();
      await addEmployeePage.open();
      await addEmployeePage.fillEmployee(employee);
      const { hits } = await simulateFault(page, CREATE, fault);
      await addEmployeePage.form.save();
      await addEmployeePage.toast.expectMessage(message);
      await addEmployeePage.expectUrl(/\/pim\/addEmployee$/);
      await addEmployeePage.firstName.expectValue(employee.firstName);
      await addEmployeePage.lastName.expectValue(employee.lastName);
      await addEmployeePage.employeeId.expectValue(employee.employeeId);
      expect(hits()).toBe(1);
    });
  }

  test('una busqueda lenta muestra que esta cargando', async ({ page, employeeListPage }) => {
    await employeeListPage.open();
    const { hits, release } = await holdRequests(page, LIST);
    await employeeListPage.submit();
    await employeeListPage.table.expectLoading();
    release();
    await employeeListPage.table.expectLoaded();
    await employeeListPage.table.expectSomeRecords();
    expect(hits()).toBe(1);
  });

  test('buscar con la sesion caducada lleva al login', async ({ page, employeeListPage, loginPage }) => {
    await employeeListPage.open();
    // Solo olvida la sesion en este navegador: no la cierra en el servidor.
    await page.context().clearCookies();
    await employeeListPage.submit();
    await loginPage.waitUntilLoaded();
    await loginPage.expectCurrent();
  });

  test('crear un empleado con la sesion caducada lleva al login y no lo guarda', async ({
    page,
    addEmployeePage,
    loginPage,
    newEmployee,
    employees,
  }) => {
    const employee = newEmployee();
    await addEmployeePage.open();
    // Con esa comprobacion ya terminada, solo Guardar puede llevar al login.
    await addEmployeePage.fillEmployeeAndCheckId(employee);
    await page.context().clearCookies();
    // Guardar repite la comprobacion del Id antes de enviar el alta: ahi descubre que no hay sesion.
    await addEmployeePage.form.save();
    await loginPage.waitUntilLoaded();
    await loginPage.expectCurrent();

    const response = await employees.findByEmployeeId(employee.employeeId);
    await expectStatus(response, 200);
    expect((await parseBody(response, listOf(employeeSchema))).data).toEqual([]);
  });

  test('editar un empleado con la sesion caducada lleva al login y no lo cambia', async ({
    page,
    createEmployee,
    personalDetailsPage,
    loginPage,
    employees,
    requestLog,
  }) => {
    const employee = await createEmployee();
    await personalDetailsPage.openFor(employee.empNumber);
    await personalDetailsPage.firstName.fill('QAcaducada');
    await page.context().clearCookies();
    await personalDetailsPage.form.save();
    await loginPage.waitUntilLoaded();
    await loginPage.expectCurrent();
    expect(requestLog.count('PUT', `/employees/${employee.empNumber}/personal-details`)).toBe(1);

    const response = await employees.personalDetails(employee.empNumber);
    await expectStatus(response, 200);
    expect((await parseBody(response, dataOf(employeeSchema))).data).toEqual(employee);
  });

  test('una lista que no carga no dice que esta vacia', async ({ page, employeeListPage }) => {
    const { hits } = await simulateFault(page, LIST, SERVER_ERROR);
    await employeeListPage.open();
    await employeeListPage.toast.expectMessage(SERVER_ERROR.body.error.message);
    await employeeListPage.table.expectLoaded();
    expect(hits()).toBe(1);
    await knownDefect(
      'si la lista no se puede cargar, muestra "No Records Found" como si no hubiera empleados',
      'Received: "No Records Found"',
      () => employeeListPage.table.expectNotEmptyMessage(),
    );
  });

  test('un error que no es JSON tambien avisa', async ({ page, employeeListPage }) => {
    await employeeListPage.open();
    const { hits } = await simulateFault(page, LIST, 'error-html');
    await employeeListPage.submit();
    await expect.poll(hits).toBe(1);
    await employeeListPage.table.expectLoaded();
    await knownDefect('un error 502 con HTML no muestra ningun aviso', 'element(s) not found', () =>
      employeeListPage.toast.expectAny(),
    );
  });

  test('se puede reintentar tras un error al guardar', async ({ page, addEmployeePage, newEmployee }) => {
    await addEmployeePage.open();
    await addEmployeePage.fillEmployee(newEmployee());
    const { hits } = await simulateFault(page, CREATE, SERVER_ERROR);
    await addEmployeePage.form.save();
    await addEmployeePage.toast.expectMessage(SERVER_ERROR.body.error.message);
    expect(hits()).toBe(1);
    await knownDefect(
      'tras un error al guardar, el formulario queda bloqueado cargando y hay que volver a empezar',
      'Received: visible',
      () => addEmployeePage.form.waitUntilReady(),
    );
  });

  test('un doble clic en Guardar envia una sola alta', async ({ page, addEmployeePage, newEmployee }) => {
    await addEmployeePage.open();
    await addEmployeePage.fillEmployee(newEmployee());
    const { hits } = await simulateFault(page, CREATE, SERVER_ERROR);
    await addEmployeePage.form.doubleClickSave();
    await addEmployeePage.form.expectSaving();
    await expect.poll(hits).toBeGreaterThan(0);
    await knownDefect('un doble clic en Guardar envia el alta dos veces', 'Received: 2', async () =>
      expect(hits()).toBe(1),
    );
  });
});
