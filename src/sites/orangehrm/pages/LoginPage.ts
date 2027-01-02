import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { FieldComponent } from '../components/FieldComponent';
import type { UserData } from '../data/factories';

export class LoginPage extends BasePage {
  readonly path = '/auth/login';
  readonly username: FieldComponent;
  readonly password: FieldComponent;
  protected readonly readyLocator: Locator;
  private readonly alert: Locator;

  constructor(page: Page) {
    super(page);
    this.username = new FieldComponent(page, 'Username');
    this.password = new FieldComponent(page, 'Password');
    this.readyLocator = page.getByRole('button', { name: 'Login' });
    this.alert = page.getByRole('alert');
  }

  async login({ username, password }: UserData): Promise<void> {
    await this.step(`Login como "${username}"`, async () => {
      await this.username.fill(username);
      await this.password.fill(password, { secret: true });
      await this.click(this.readyLocator, 'boton Login');
    });
  }

  async expectRejected(message: string): Promise<void> {
    await expect(this.alert).toHaveText(message);
    await this.expectCurrent();
  }

  async expectCurrent(): Promise<void> {
    await this.expectUrl(/\/auth\/login$/);
  }
}
