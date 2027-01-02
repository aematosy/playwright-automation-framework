import { expectAccessible } from '@core/accessibility';
import { simulateFault } from '@core/faults';
import type { Fault, RequestMatch } from '@core/faults';
import {
  buildBuzzFeed,
  buildEmployeeDistribution,
  buildEmployeesOnLeave,
  buildLeaveList,
} from '@sites/orangehrm/data/factories';
import { test, expect } from '@sites/orangehrm/fixtures';
import { CandidateListPage } from '@sites/orangehrm/pages/CandidateListPage';
import { EmployeeListPage } from '@sites/orangehrm/pages/EmployeeListPage';
import { LeaveListPage } from '@sites/orangehrm/pages/LeaveListPage';
import { UserListPage } from '@sites/orangehrm/pages/UserListPage';
import { NO_SESSION } from '@sites/orangehrm/session';

const LEAVE_LIST: RequestMatch = {
  method: 'GET',
  path: '/api/v2/leave/employees/leave-requests',
  query: 'offset',
};

/**
 * Lo que publican otras personas en el panel cambia los problemas: una foto, un video, o publicaciones,
 * permisos o grupos suficientes para que aparezca una barra de desplazamiento. Las imagenes no se piden.
 */
const DASHBOARD_CONTENT: [path: string, response: Fault][] = [
  ['/api/v2/buzz/feed', { status: 200, body: buildBuzzFeed(5) }],
  ['/api/v2/dashboard/employees/leaves', { status: 200, body: buildEmployeesOnLeave() }],
  ['/api/v2/dashboard/employees/subunit', { status: 200, body: buildEmployeeDistribution('subunit') }],
  ['/api/v2/dashboard/employees/locations', { status: 200, body: buildEmployeeDistribution('location') }],
  ['/buzz/photo/1', 'sin-red'],
  ['/pim/viewPhoto/empNumber/1', 'sin-red'],
];

/** Comunes a toda la aplicacion: pagina sin idioma, menu superior mal formado y poco contraste. */
const layout = { 'html-has-lang': 1, list: 1, 'color-contrast': 'variable' } as const;
/** Casillas sin etiqueta: la de la cabecera y la de cada fila. */
const CHECKBOXES = ':is(.oxd-table-header, .oxd-table-card-cell-checkbox) input[type="checkbox"]';
/** Campo de los filtros sin etiqueta asociada, localizado por el texto que muestra encima. */
const filter = (name: string) => `.oxd-input-group:has(label:text-is("${name}")) .oxd-input`;

/**
 * Lista con filtros. `fields` son sus campos sin etiqueta: se declaran uno a uno para que falle si aparece otro.
 * Los botones de icono sin nombre son el menu, los filtros, las paginas y los de cada fila. Limite: un boton
 * de icono nuevo dentro de una fila no se detecta.
 */
const list = (...fields: string[]) => ({
  ...layout,
  'button-name': {
    selector:
      '.oxd-main-menu-button, .--toggle > .oxd-icon-button, .oxd-table-card .oxd-icon-button, .oxd-pagination-page-item--previous-next',
  },
  label: { selector: [CHECKBOXES, ...fields].join(', ') },
});
/** Tiene un interruptor en los filtros, y el menu de acciones de cada fila es un `<li>` fuera de una lista. */
const leaveList = {
  ...list('.orangehrm-leave-filter:has-text("Include Past Employees") input'),
  listitem: { selector: '.oxd-table-card li.oxd-table-dropdown' },
};

// Solo lectura: no crea ni modifica datos de la demo.
test.describe('Accesibilidad', { tag: ['@a11y', '@regression'] }, () => {
  test.describe('sin sesion', () => {
    test.use({ storageState: NO_SESSION });

    test('login', async ({ page, loginPage }) => {
      await loginPage.open();
      // Los cuatro enlaces a redes sociales son iconos sin nombre.
      // El contraste varia: el color del boton de la demo cambia entre visitas.
      await expectAccessible(page, { 'html-has-lang': 1, 'link-name': 4, 'color-contrast': 'variable' });
    });
  });

  test('panel', async ({ page, dashboardPage }) => {
    const simulated = await Promise.all(
      DASHBOARD_CONTENT.map(async ([path, response]) => ({
        path,
        ...(await simulateFault(page, { method: 'GET', path }, response)),
      })),
    );
    await dashboardPage.openWithWidgets();
    await dashboardPage.expectWidgetContent({ buzzPosts: 5, employeesOnLeave: 1, chartGroups: 2 });
    await expectAccessible(page, {
      ...layout,
      // Menu, fichar y un boton por cada tipo de accion pendiente.
      'button-name': {
        selector: '.oxd-main-menu-button, .orangehrm-attendance-card-action, .orangehrm-report-icon',
      },
      // En Buzz: la foto no tiene texto alternativo y la lista no se puede desplazar con el teclado.
      // Sin cubrir: con muchos datos, los permisos de hoy y los dos graficos tienen el mismo problema de teclado.
      'image-alt': { selector: '.orangehrm-buzz-widget-picture' },
      'scrollable-region-focusable': {
        selector: '.orangehrm-dashboard-widget-body:has(.orangehrm-buzz-widget)',
      },
    });
    for (const { path, hits } of simulated) expect(hits(), path).toBeGreaterThan(0);
  });

  test('alta de empleado', async ({ page, addEmployeePage }) => {
    await addEmployeePage.open();
    await expectAccessible(page, { ...layout, 'button-name': 2, label: 3 });
  });

  for (const { caso, PageObject, known } of [
    { caso: 'lista de permisos', PageObject: LeaveListPage, known: leaveList },
    { caso: 'lista de empleados', PageObject: EmployeeListPage, known: list(filter('Employee Id')) },
    { caso: 'lista de candidatos', PageObject: CandidateListPage, known: list() },
    { caso: 'lista de usuarios', PageObject: UserListPage, known: list(filter('Username')) },
  ]) {
    test(caso, async ({ page }) => {
      await new PageObject(page).openWithRows();
      await expectAccessible(page, known);
    });
  }

  // En la demo puede no haber permisos: con la respuesta simulada, las filas se comprueban siempre.
  test('lista de permisos con filas', async ({ page, leaveListPage }) => {
    const { hits } = await simulateFault(page, LEAVE_LIST, { status: 200, body: buildLeaveList(2) });
    await leaveListPage.openWithRows();
    await leaveListPage.table.expectRowCount(2);
    await expectAccessible(page, leaveList);
    expect(hits()).toBe(1);
  });
});
