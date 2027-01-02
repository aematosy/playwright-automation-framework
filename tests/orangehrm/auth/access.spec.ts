import type { APIResponse } from '@playwright/test';
import { test, expect } from '@sites/orangehrm/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { knownDefect } from '@core/knownDefect';
import { EmployeesService } from '@sites/orangehrm/api/EmployeesService';
import { UsersService } from '@sites/orangehrm/api/UsersService';
import {
  dataOf,
  employeeSchema,
  errorSchema,
  invalidParamsSchema,
  listOf,
  userRoleSchema,
} from '@sites/orangehrm/api/models';
import { buildUser } from '@sites/orangehrm/data/factories';
import { NO_SESSION } from '@sites/orangehrm/session';

test.use({ storageState: NO_SESSION, trace: 'off' });

test.describe('Acceso sin sesion', { tag: ['@auth', '@critical', '@regression', '@negative'] }, () => {
  for (const path of ['pim/viewEmployeeList', 'admin/viewSystemUsers', 'dashboard/index']) {
    test(`${path} lleva al login`, async ({ restrictedPage, loginPage }) => {
      await restrictedPage.visit(`./${path}`);
      await loginPage.waitUntilLoaded();
      await loginPage.expectCurrent();
    });
  }

  test('la API de empleados responde 401', async ({ apiRequest }) => {
    const response = await new EmployeesService(apiRequest).list();
    await expectStatus(response, 401);
    expect((await parseBody(response, errorSchema)).error.message).toBe('Session expired');
  });
});

const invalidParams = async (response: APIResponse) =>
  (await parseBody(response, invalidParamsSchema)).error.data.invalidParamKeys;

test.describe('Permisos del rol ESS', { tag: ['@auth', '@critical', '@regression', '@negative'] }, () => {
  test('solo ve su menu y no accede a la administracion', async ({
    page,
    createEssUser,
    loginPage,
    dashboardPage,
    restrictedPage,
  }) => {
    const user = await createEssUser();
    await loginPage.open();
    await loginPage.login(user);
    await dashboardPage.waitUntilLoaded();
    await dashboardPage.sideMenu.expectOptions([
      'Leave',
      'Time',
      'My Info',
      'Performance',
      'Dashboard',
      'Directory',
      'Claim',
      'Buzz',
    ]);

    for (const path of ['admin/viewSystemUsers', 'pim/viewEmployeeList', 'recruitment/viewCandidates']) {
      await test.step(`${path} esta prohibida`, async () => {
        expect(await restrictedPage.visit(`./${path}`)).toBe(403);
        await restrictedPage.expectDenied();
      });
    }
    await expectStatus(await new UsersService(page.request).list(), 403);
  });

  test('no puede hacerse administrador ni crear usuarios', async ({ ess, adminRequest, createEmployee }) => {
    const { id, username, employee } = ess.user;
    const other = await createEmployee();
    const newUser = buildUser();
    const asEmployee = new UsersService(ess.request);
    const asAdmin = new UsersService(adminRequest);

    await expectStatus(await asEmployee.changeRole(id, employee.empNumber, username, 'Admin'), 403);
    const { data } = await parseBody(await asAdmin.get(id), dataOf(userRoleSchema));
    expect(data).toEqual({ id, userName: username, userRole: { name: 'ESS' } });

    await expectStatus(await asEmployee.createEss(other.empNumber, newUser), 403);
    // El administrador puede crearlo ahora: el nombre sigue libre.
    await expectStatus(await asAdmin.createEss(other.empNumber, newUser), 200);
  });

  test('no puede crear ni borrar empleados', async ({ ess, employees, createEmployee, newEmployee }) => {
    const asEmployee = new EmployeesService(ess.request);
    const rejected = newEmployee();
    await expectStatus(await asEmployee.create(rejected), 403);
    const found = await employees.findByEmployeeId(rejected.employeeId);
    expect((await parseBody(found, listOf(employeeSchema))).data).toEqual([]);

    const other = await createEmployee();
    await expectStatus(await asEmployee.delete([other.empNumber]), 403);
    const kept = await employees.personalDetails(other.empNumber);
    expect((await parseBody(kept, dataOf(employeeSchema))).data).toEqual(other);
  });

  test('no puede ver ni cambiar los datos de otro empleado', async ({ ess, employees, createEmployee }) => {
    const other = await createEmployee();
    const asEmployee = new EmployeesService(ess.request);
    // Solo los campos del formulario: con otros, la API lo rechazaria por el cuerpo y no por el permiso.
    const { lastName, employeeId } = other;
    const changes = { firstName: 'QAintruso', lastName, employeeId };

    // La API trata al empleado ajeno como si no existiera.
    const view = await asEmployee.personalDetails(other.empNumber);
    await expectStatus(view, 422);
    expect(await invalidParams(view)).toEqual(['empNumber']);
    const update = await asEmployee.updatePersonalDetails(other.empNumber, changes);
    await expectStatus(update, 422);
    expect(await invalidParams(update)).toEqual(['empNumber']);

    const kept = await employees.personalDetails(other.empNumber);
    expect((await parseBody(kept, dataOf(employeeSchema))).data).toEqual(other);
  });

  // Su pantalla muestra ese campo bloqueado: solo lo cambia un administrador.
  test('no puede cambiar su propio Employee Id por la API', async ({ ess, employees, newEmployee }) => {
    const { empNumber, firstName, lastName, employeeId } = ess.user.employee;
    // Con el mismo apellido, la limpieza encuentra al empleado aunque su Id haya cambiado.
    const changed = newEmployee({ firstName, lastName });
    const response = await new EmployeesService(ess.request).updatePersonalDetails(empNumber, changed);
    // Si algun dia lo rechaza, falla aqui con el motivo.
    await expectStatus(response, 200);

    const saved = await parseBody(await employees.personalDetails(empNumber), dataOf(employeeSchema));
    await knownDefect(
      'la API deja a un empleado cambiar su propio Employee Id',
      `Received: "${changed.employeeId}"`,
      async () => expect(saved.data.employeeId).toBe(employeeId),
    );
  });
});
