import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { FieldComponent } from '../components/FieldComponent';
import { FormComponent } from '../components/FormComponent';
import { ToastComponent } from '../components/ToastComponent';
import type { EmployeeData } from '../data/factories';

export class AddEmployeePage extends BasePage {
  readonly path = '/pim/addEmployee';
  readonly firstName: FieldComponent;
  readonly middleName: FieldComponent;
  readonly lastName: FieldComponent;
  readonly employeeId: FieldComponent;
  readonly form: FormComponent;
  readonly toast: ToastComponent;
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.firstName = FieldComponent.byPlaceholder(page, 'First Name');
    this.middleName = FieldComponent.byPlaceholder(page, 'Middle Name');
    this.lastName = FieldComponent.byPlaceholder(page, 'Last Name');
    this.employeeId = new FieldComponent(page, 'Employee Id');
    this.form = new FormComponent(page);
    this.toast = new ToastComponent(page);
    this.readyLocator = page.getByRole('heading', { name: 'Add Employee' });
  }

  /** La aplicacion propone un Id al cargar: si llega tarde, pisaria el nuestro. */
  override async waitUntilLoaded(): Promise<this> {
    await super.waitUntilLoaded();
    await this.form.waitUntilReady();
    await this.employeeId.waitUntilFilled();
    return this;
  }

  async fillEmployee({ firstName, lastName, employeeId }: EmployeeData): Promise<void> {
    await this.firstName.fill(firstName);
    await this.lastName.fill(lastName);
    await this.employeeId.fill(employeeId);
  }

  /** Escribir el Id lanza, medio segundo despues, la comprobacion de que esta libre: aqui se espera su respuesta. */
  async fillEmployeeAndCheckId(employee: EmployeeData): Promise<void> {
    await this.step('Rellenar y esperar la comprobacion del Id', async () => {
      const checked = this.page.waitForResponse((response) => {
        const { pathname, searchParams } = new URL(response.url());
        return pathname.endsWith('/validation/unique') && searchParams.get('value') === employee.employeeId;
      });
      const [response] = await Promise.all([checked, this.fillEmployee(employee)]);
      expect(response.status(), 'La comprobacion del Id fallo').toBe(200);
    });
  }
}
