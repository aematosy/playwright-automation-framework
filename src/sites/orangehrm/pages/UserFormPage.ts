import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { AutocompleteComponent } from '../components/AutocompleteComponent';
import { FieldComponent } from '../components/FieldComponent';
import { FormComponent } from '../components/FormComponent';
import { SelectComponent } from '../components/SelectComponent';
import { ToastComponent } from '../components/ToastComponent';

/** Alta y edicion de usuarios. */
export class UserFormPage extends BasePage {
  readonly path = '/admin/saveSystemUser';
  readonly role: SelectComponent;
  readonly status: SelectComponent;
  readonly employeeName: AutocompleteComponent;
  readonly username: FieldComponent;
  readonly password: FieldComponent;
  readonly confirmPassword: FieldComponent;
  readonly form: FormComponent;
  readonly toast: ToastComponent;
  protected readonly readyLocator: Locator;

  constructor(page: Page) {
    super(page);
    this.role = new SelectComponent(page, 'User Role');
    this.status = new SelectComponent(page, 'Status');
    this.employeeName = new AutocompleteComponent(page, 'Employee Name');
    this.username = new FieldComponent(page, 'Username');
    this.password = new FieldComponent(page, 'Password');
    this.confirmPassword = new FieldComponent(page, 'Confirm Password');
    this.form = new FormComponent(page);
    this.toast = new ToastComponent(page);
    this.readyLocator = page.getByRole('heading', { name: /^(Add|Edit) User$/ });
  }

  override async waitUntilLoaded(): Promise<this> {
    await super.waitUntilLoaded();
    await this.form.waitUntilReady();
    return this;
  }

  async openFor(userId: number): Promise<void> {
    await this.step(`Abrir la edicion del usuario ${userId}`, async () => {
      await this.page.goto(`./admin/saveSystemUser/${userId}`);
      await this.waitUntilLoaded();
      await this.username.waitUntilFilled();
    });
  }
}
