import { APIRequestContext } from '@playwright/test';
import { test as base, expect } from '@core/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { authFile } from '@core/env';
import { CandidatesService } from './api/CandidatesService';
import { EmployeesService } from './api/EmployeesService';
import { UsersService } from './api/UsersService';
import {
  Candidate,
  Employee,
  User,
  candidateSchema,
  dataOf,
  employeeSchema,
  listOf,
  userSchema,
} from './api/models';
import {
  CandidateData,
  EmployeeData,
  UserData,
  buildCandidate,
  buildEmployee,
  buildUser,
} from './data/factories';
import { AddCandidatePage } from './pages/AddCandidatePage';
import { AddEmployeePage } from './pages/AddEmployeePage';
import { CandidateListPage } from './pages/CandidateListPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmployeeListPage } from './pages/EmployeeListPage';
import { LeaveListPage } from './pages/LeaveListPage';
import { LoginPage } from './pages/LoginPage';
import { PersonalDetailsPage } from './pages/PersonalDetailsPage';
import { RestrictedPage } from './pages/RestrictedPage';
import { UserFormPage } from './pages/UserFormPage';
import { UserListPage } from './pages/UserListPage';
import { RequestLog } from './requestLog';
import { NO_SESSION } from './session';

type OrangehrmPages = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  restrictedPage: RestrictedPage;
  employeeListPage: EmployeeListPage;
  addEmployeePage: AddEmployeePage;
  personalDetailsPage: PersonalDetailsPage;
  userListPage: UserListPage;
  userFormPage: UserFormPage;
  leaveListPage: LeaveListPage;
  candidateListPage: CandidateListPage;
  addCandidatePage: AddCandidatePage;
  /** Paginas de un segundo navegador sin sesion, para entrar con otro usuario. */
  guest: { loginPage: LoginPage; dashboardPage: DashboardPage; request: APIRequestContext };
  requestLog: RequestLog;
};

type EssUser = UserData & Pick<User, 'id'> & { employee: Employee };

type OrangehrmData = {
  /** API con la sesion guardada del administrador, aunque la pagina no tenga sesion o use otra. */
  adminRequest: APIRequestContext;
  employees: EmployeesService;
  candidates: CandidatesService;
  /** Datos para crear un empleado por la interfaz; se borra al terminar, pase o falle el test. */
  newEmployee: (overrides?: Partial<EmployeeData>) => EmployeeData;
  /** Crea un empleado por API; se borra al terminar. */
  createEmployee: (overrides?: Partial<EmployeeData>) => Promise<Employee & EmployeeData>;
  /** Crea un empleado con usuario ESS activo; se borran juntos al terminar. */
  createEssUser: () => Promise<EssUser>;
  /** Empleado con usuario ESS y la API con su sesion iniciada. */
  ess: { user: EssUser; request: APIRequestContext };
  /** Datos para crear un candidato por la interfaz; se borra al terminar. */
  newCandidate: () => CandidateData;
  /** Crea un candidato sin vacante por API; se borra al terminar. */
  createCandidate: () => Promise<Candidate & CandidateData>;
};

export const test = base.extend<OrangehrmPages & OrangehrmData>({
  loginPage: ({ page }, use) => use(new LoginPage(page)),
  dashboardPage: ({ page }, use) => use(new DashboardPage(page)),
  restrictedPage: ({ page }, use) => use(new RestrictedPage(page)),
  employeeListPage: ({ page }, use) => use(new EmployeeListPage(page)),
  addEmployeePage: ({ page }, use) => use(new AddEmployeePage(page)),
  personalDetailsPage: ({ page }, use) => use(new PersonalDetailsPage(page)),
  userListPage: ({ page }, use) => use(new UserListPage(page)),
  userFormPage: ({ page }, use) => use(new UserFormPage(page)),
  leaveListPage: ({ page }, use) => use(new LeaveListPage(page)),
  candidateListPage: ({ page }, use) => use(new CandidateListPage(page)),
  addCandidatePage: ({ page }, use) => use(new AddCandidatePage(page)),
  guest: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: NO_SESSION });
    const page = await context.newPage();
    await use({
      loginPage: new LoginPage(page),
      dashboardPage: new DashboardPage(page),
      request: page.request,
    });
    await context.close();
  },
  requestLog: ({ page }, use) => use(new RequestLog(page)),

  adminRequest: async ({ playwright, baseURL, ignoreHTTPSErrors, extraHTTPHeaders, proxy }, use) => {
    const request = await playwright.request.newContext({
      baseURL,
      ignoreHTTPSErrors,
      extraHTTPHeaders,
      proxy,
      storageState: authFile,
    });
    await use(request);
    await request.dispose();
  },
  employees: ({ adminRequest }, use) => use(new EmployeesService(adminRequest)),
  candidates: ({ adminRequest }, use) => use(new CandidatesService(adminRequest)),

  newEmployee: async ({ employees }, use) => {
    const built: EmployeeData[] = [];
    await use((overrides) => {
      const data = buildEmployee(overrides);
      built.push(data);
      return data;
    });
    const own: number[] = [];
    for (const { employeeId, lastName } of built) {
      const { data } = await parseBody(await employees.findByEmployeeId(employeeId), listOf(employeeSchema));
      // Comprueba tambien el apellido: nunca se debe borrar un registro ajeno.
      const found = data.filter((e) => e.employeeId === employeeId && e.lastName.trim() === lastName.trim());
      own.push(...found.map((e) => e.empNumber));
    }
    if (own.length) await expectStatus(await employees.delete(own), 200);
  },
  createEmployee: async ({ employees, newEmployee }, use) => {
    await use(async (overrides) => {
      const data = newEmployee(overrides);
      const response = await employees.create(data);
      await expectStatus(response, 200);
      const created = await parseBody(response, dataOf(employeeSchema));
      return { ...created.data, ...data };
    });
  },
  createEssUser: async ({ adminRequest, createEmployee }, use) => {
    const users = new UsersService(adminRequest);
    await use(async () => {
      const employee = await createEmployee();
      const data = buildUser();
      const response = await users.createEss(employee.empNumber, data);
      await expectStatus(response, 200);
      const created = await parseBody(response, dataOf(userSchema));
      return { ...data, id: created.data.id, employee };
    });
  },
  ess: async ({ createEssUser, guest }, use) => {
    const user = await createEssUser();
    await guest.loginPage.open();
    await guest.loginPage.login(user);
    await guest.dashboardPage.waitUntilLoaded();
    await use({ user, request: guest.request });
  },

  newCandidate: async ({ candidates }, use) => {
    const built: CandidateData[] = [];
    await use(() => {
      const data = buildCandidate();
      built.push(data);
      return data;
    });
    const own: number[] = [];
    for (const { keywords, lastName } of built) {
      const { data } = await parseBody(await candidates.findByKeywords(keywords), listOf(candidateSchema));
      own.push(...data.filter((c) => c.lastName === lastName).map((c) => c.id));
    }
    if (own.length) await expectStatus(await candidates.delete(own), 200);
  },
  createCandidate: async ({ candidates, newCandidate }, use) => {
    await use(async () => {
      const data = newCandidate();
      const response = await candidates.create(data);
      await expectStatus(response, 200);
      const created = await parseBody(response, dataOf(candidateSchema.pick({ id: true })));
      const found = await parseBody(await candidates.get(created.data.id), dataOf(candidateSchema));
      return { ...found.data, ...data };
    });
  },
});

export { expect };
