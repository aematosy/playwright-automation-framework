import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';

export class LoginPage extends BasePage {
  readonly path = '/auth/login';
  protected readonly readyLocator: Locator;
  private readonly email: Locator;
  private readonly password: Locator;
  private readonly submit: Locator;

  constructor(page: Page) {
    super(page);
    this.email = page.getByRole('textbox', { name: 'Email address' });
    this.password = page.getByLabel('Password *');
    this.submit = page.getByRole('button', { name: 'Login', exact: true });
    this.readyLocator = this.submit;
  }

  async login({ username, password }: { username: string; password: string }): Promise<void> {
    await this.step(`Login como "${username}"`, async () => {
      await this.fill(this.email, username, 'email');
      await this.fill(this.password, password, 'password', { secret: true });
      await this.click(this.submit, 'boton Login');
    });
  }
}
