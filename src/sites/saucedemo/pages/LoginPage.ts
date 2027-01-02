import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { UserCredentials } from '../types';

export class LoginPage extends BasePage {
  readonly path = '/';
  protected readonly readyLocator: Locator;
  private readonly username: Locator;
  private readonly password: Locator;
  private readonly submit: Locator;
  private readonly error: Locator;

  constructor(page: Page) {
    super(page);
    this.username = page.getByRole('textbox', { name: 'Username' });
    // Un input de tipo password no tiene rol ARIA: no se puede usar getByRole.
    this.password = page.getByPlaceholder('Password');
    this.submit = page.getByRole('button', { name: 'Login' });
    this.error = page.getByTestId('error');
    this.readyLocator = this.submit;
  }

  async login({ username, password }: UserCredentials): Promise<void> {
    await this.step(`Login como "${username}"`, async () => {
      await this.fill(this.username, username, 'usuario');
      await this.fill(this.password, password, 'password', { secret: true });
      await this.click(this.submit, 'boton Login');
    });
  }

  async expectError(message: string | RegExp): Promise<void> {
    await expect(this.error).toBeVisible();
    await expect(this.error).toContainText(message);
  }

  async expectLoggedOut(): Promise<void> {
    await expect(this.submit).toBeVisible();
  }
}
