import { test } from '@sites/orangehrm/fixtures';
import { buildEmployee, buildUser } from '@sites/orangehrm/data/factories';

test.describe('Usuarios', { tag: '@regression' }, () => {
  test(
    'crear un usuario ESS y encontrarlo',
    { tag: ['@critical', '@e2e'] },
    async ({ createEmployee, userFormPage, userListPage }) => {
      const employee = await createEmployee();
      const fullName = `${employee.firstName} ${employee.lastName}`;
      const { username, password } = buildUser();
      await userFormPage.open();
      await userFormPage.role.choose('ESS');
      await userFormPage.status.choose('Enabled');
      await userFormPage.employeeName.choose(fullName);
      await userFormPage.username.fill(username);
      await userFormPage.password.fill(password, { secret: true });
      await userFormPage.confirmPassword.fill(password, { secret: true });
      await userFormPage.form.save();
      await userFormPage.toast.expectMessage('Successfully Saved');

      await userListPage.open();
      await userListPage.searchByUsername(username);
      await userListPage.table.expectSummary('(1) Record Found');
      await userListPage.table.expectCells(username, [username, 'ESS', fullName, 'Enabled']);
    },
  );

  test(
    'un usuario desactivado no puede entrar',
    { tag: ['@critical', '@negative'] },
    async ({ createEssUser, userFormPage, guest }) => {
      const user = await createEssUser();
      await userFormPage.openFor(user.id);
      await userFormPage.status.choose('Disabled');
      await userFormPage.form.save();
      await userFormPage.toast.expectMessage('Successfully Updated');

      await guest.loginPage.open();
      await guest.loginPage.login(user);
      await guest.loginPage.expectRejected('Account disabled');
    },
  );

  test(
    'un usuario borrado deja de poder entrar',
    { tag: ['@critical', '@negative'] },
    async ({ createEssUser, userListPage, guest }) => {
      const user = await createEssUser();
      // Antes del borrado las credenciales sirven: el rechazo posterior no se debe a una clave erronea.
      await guest.loginPage.open();
      await guest.loginPage.login(user);
      await guest.dashboardPage.waitUntilLoaded();
      await guest.dashboardPage.userMenu.open();
      await guest.dashboardPage.userMenu.logout();
      await guest.loginPage.waitUntilLoaded();

      await userListPage.open();
      await userListPage.searchByUsername(user.username);
      await userListPage.table.delete(user.username);
      await userListPage.deleteDialog.confirm();
      await userListPage.toast.expectMessage('Successfully Deleted');

      await guest.loginPage.login(user);
      await guest.loginPage.expectRejected('Invalid credentials');
    },
  );
});

test.describe('Validaciones del alta de usuario', { tag: ['@regression', '@negative'] }, () => {
  test('longitud del nombre de usuario', async ({ userFormPage }) => {
    await userFormPage.open();
    await userFormPage.username.fill('QAab');
    await userFormPage.username.expectError('Should be at least 5 characters');
    await userFormPage.username.fill('Q'.repeat(41));
    await userFormPage.username.expectError('Should not exceed 40 characters');
  });

  test('nombre de usuario repetido, tambien en mayusculas', async ({ createEssUser, userFormPage }) => {
    const { username } = await createEssUser();
    await userFormPage.open();
    await userFormPage.username.fill(username);
    await userFormPage.username.expectError('Already exists');
    // Un nombre libre quita el error: el siguiente mensaje no puede ser el anterior.
    await userFormPage.username.fill(buildUser().username);
    await userFormPage.username.expectNoError();
    await userFormPage.username.fill(username.toUpperCase());
    await userFormPage.username.expectError('Already exists');
  });

  test('politica de claves', async ({ userFormPage }) => {
    const rules = [
      { clave: 'Qa1abc', error: 'Should have at least 7 characters' },
      { clave: 'abcdefg', error: 'Your password must contain minimum 1 number' },
      { clave: 'ABCDEF1', error: 'Your password must contain minimum 1 lower-case letter' },
      { clave: 'con espacio1!', error: 'Your password should not contain spaces' },
      { clave: `Qa1!${'x'.repeat(61)}`, error: 'Should not exceed 64 characters' },
    ];
    await userFormPage.open();
    for (const { clave, error } of rules) {
      await userFormPage.password.fill(clave);
      await userFormPage.password.expectError(error);
    }
  });

  test('la confirmacion debe coincidir con la clave', async ({ userFormPage }) => {
    const { password } = buildUser();
    await userFormPage.open();
    await userFormPage.password.fill(password, { secret: true });
    await userFormPage.confirmPassword.fill(`${password}x`, { secret: true });
    await userFormPage.confirmPassword.expectError('Passwords do not match');
  });

  test('el empleado debe elegirse de la lista', async ({ userFormPage }) => {
    await userFormPage.open();
    await userFormPage.employeeName.search(buildEmployee().firstName);
    await userFormPage.form.save();
    await userFormPage.employeeName.expectError('Invalid');
  });
});
