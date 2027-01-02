import { knownDefect } from '@core/knownDefect';
import { test, expect } from '@sites/orangehrm/fixtures';

/**
 * Defectos de OrangeHRM. Cada test describe el comportamiento correcto y falla cuando se corrige.
 * No hay requisitos escritos: el comportamiento correcto es una suposicion razonable.
 */
test.describe('Defectos conocidos', { tag: '@regression' }, () => {
  const spaces = [
    { caso: 'espacio al final del nombre', before: '', after: ' ' },
    { caso: 'espacio al principio del apellido', before: ' ', after: '' },
  ];
  for (const { caso, before, after } of spaces) {
    test(`D1: un empleado creado con ${caso} se encuentra por su nombre completo`, async ({
      newEmployee,
      addEmployeePage,
      personalDetailsPage,
      employeeListPage,
    }) => {
      const employee = newEmployee();
      await addEmployeePage.open();
      await addEmployeePage.fillEmployee({
        ...employee,
        firstName: employee.firstName + after,
        lastName: before + employee.lastName,
      });
      await addEmployeePage.form.save();
      await addEmployeePage.toast.expectMessage('Successfully Saved');
      await personalDetailsPage.waitUntilLoaded();

      await employeeListPage.open();
      await employeeListPage.searchById(employee.employeeId);
      await employeeListPage.table.expectSummary('(1) Record Found');
      await employeeListPage.open();
      await employeeListPage.searchByName(`${employee.firstName} ${employee.lastName}`);
      await knownDefect(
        'los espacios sobrantes se guardan y el nombre no se encuentra',
        'Received: "No Records Found"',
        () => employeeListPage.table.expectSummary('(1) Record Found'),
      );
    });
  }

  test(
    'D2: una fecha de nacimiento futura se rechaza',
    { tag: '@negative' },
    async ({ createEmployee, personalDetailsPage }) => {
      const { empNumber } = await createEmployee();
      await personalDetailsPage.openFor(empNumber);
      // Una fecha mal escrita si se rechaza: demuestra que el error del campo se detecta.
      await personalDetailsPage.birthDate.fill('abc');
      await personalDetailsPage.birthDate.expectSomeError();
      await personalDetailsPage.birthDate.setDate('1990-01-31');
      await personalDetailsPage.birthDate.expectNoError();
      await personalDetailsPage.birthDate.setDate('2050-01-01');
      await personalDetailsPage.form.save();
      // Si el servidor empieza a rechazarla, el test falla aqui.
      await personalDetailsPage.toast.expectMessage('Successfully Updated');
      await knownDefect('se acepta una fecha de nacimiento futura', 'element(s) not found', () =>
        personalDetailsPage.birthDate.expectSomeError(),
      );
    },
  );

  test('D3: un candidato sin vacante no muestra responsable de contratacion', async ({
    createCandidate,
    candidateListPage,
  }) => {
    const candidate = await createCandidate();
    const fullName = `${candidate.firstName} ${candidate.lastName}`;
    expect(candidate.vacancy).toBeNull();
    await candidateListPage.open();
    await candidateListPage.searchByKeywords(candidate.keywords);
    await candidateListPage.table.expectRow(fullName);
    await knownDefect('Hiring Manager muestra "(Deleted)" sin haber vacante', 'Received: 1', () =>
      candidateListPage.table.expectCellAbsent(fullName, '(Deleted)'),
    );
  });

  test('D4: la cabecera del empleado muestra el nombre recien guardado', async ({
    createEmployee,
    personalDetailsPage,
  }) => {
    const { empNumber, firstName, lastName } = await createEmployee();
    await personalDetailsPage.openFor(empNumber);
    await personalDetailsPage.expectHeaderName(`${firstName} ${lastName}`);
    await personalDetailsPage.firstName.fill(`${firstName}Nuevo`);
    await personalDetailsPage.form.save();
    await personalDetailsPage.toast.expectMessage('Successfully Updated');
    await knownDefect('la cabecera conserva el nombre anterior', `Received: "${firstName} ${lastName}"`, () =>
      personalDetailsPage.expectHeaderName(`${firstName}Nuevo ${lastName}`),
    );
  });
});
