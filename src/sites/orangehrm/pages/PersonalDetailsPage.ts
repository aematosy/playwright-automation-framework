import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { DateComponent } from '../components/DateComponent';
import { FieldComponent } from '../components/FieldComponent';
import { FormComponent } from '../components/FormComponent';
import { SelectComponent } from '../components/SelectComponent';
import { ToastComponent } from '../components/ToastComponent';

export class PersonalDetailsPage extends BasePage {
  readonly path = '/pim/viewPersonalDetails';
  readonly firstName: FieldComponent;
  readonly middleName: FieldComponent;
  readonly lastName: FieldComponent;
  readonly nationality: SelectComponent;
  readonly birthDate: DateComponent;
  readonly form: FormComponent;
  readonly toast: ToastComponent;
  protected readonly readyLocator: Locator;
  private readonly headerName: Locator;

  constructor(page: Page) {
    super(page);
    this.firstName = FieldComponent.byPlaceholder(page, 'First Name');
    this.middleName = FieldComponent.byPlaceholder(page, 'Middle Name');
    this.lastName = FieldComponent.byPlaceholder(page, 'Last Name');
    this.nationality = new SelectComponent(page, 'Nationality');
    this.birthDate = new DateComponent(page, 'Date of Birth');
    // La pantalla tiene un segundo formulario, el de campos personalizados.
    this.form = new FormComponent(
      page,
      page.locator('form').filter({ has: page.getByPlaceholder('First Name') }),
    );
    this.toast = new ToastComponent(page);
    this.readyLocator = page.getByRole('heading', { name: 'Personal Details' });
    this.headerName = page.locator('.orangehrm-edit-employee-name');
  }

  async openFor(empNumber: number): Promise<void> {
    await this.step(`Abrir los datos personales del empleado ${empNumber}`, async () => {
      await this.page.goto(`./pim/viewPersonalDetails/empNumber/${empNumber}`);
      await this.waitUntilLoaded();
    });
  }

  override async waitUntilLoaded(): Promise<this> {
    await super.waitUntilLoaded();
    await this.form.waitUntilReady();
    await this.lastName.waitUntilFilled();
    return this;
  }

  /** Nombre que se muestra sobre la foto. */
  async expectHeaderName(name: string): Promise<void> {
    await expect(this.headerName).toHaveText(name);
  }
}
