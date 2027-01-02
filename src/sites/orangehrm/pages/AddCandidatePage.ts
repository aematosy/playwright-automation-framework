import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { DateComponent } from '../components/DateComponent';
import { FieldComponent } from '../components/FieldComponent';
import { FormComponent } from '../components/FormComponent';
import { ToastComponent } from '../components/ToastComponent';
import type { CandidateData } from '../data/factories';

export class AddCandidatePage extends BasePage {
  readonly path = '/recruitment/addCandidate';
  readonly email: FieldComponent;
  readonly form: FormComponent;
  readonly toast: ToastComponent;
  protected readonly readyLocator: Locator;
  private readonly firstName: FieldComponent;
  private readonly lastName: FieldComponent;
  private readonly keywords: FieldComponent;
  private readonly applicationDate: DateComponent;

  constructor(page: Page) {
    super(page);
    this.firstName = FieldComponent.byPlaceholder(page, 'First Name');
    this.lastName = FieldComponent.byPlaceholder(page, 'Last Name');
    this.email = new FieldComponent(page, 'Email');
    this.keywords = new FieldComponent(page, 'Keywords');
    this.applicationDate = new DateComponent(page, 'Date of Application');
    this.form = new FormComponent(page);
    this.toast = new ToastComponent(page);
    this.readyLocator = page.getByRole('heading', { name: 'Add Candidate' });
  }

  override async waitUntilLoaded(): Promise<this> {
    await super.waitUntilLoaded();
    await this.form.waitUntilReady();
    await this.applicationDate.waitUntilFilled();
    return this;
  }

  async fillCandidate({ firstName, lastName, email, keywords }: CandidateData): Promise<void> {
    await this.firstName.fill(firstName);
    await this.lastName.fill(lastName);
    await this.email.fill(email);
    await this.keywords.fill(keywords);
  }
}
