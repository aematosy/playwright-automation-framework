import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { MessagesComponent } from '../components/MessagesComponent';

export class LoginPage extends BasePage {
  readonly path = '/login';
  protected readonly readyLocator: Locator;
  readonly messages: MessagesComponent;
  private readonly username: Locator;
  private readonly password: Locator;
  private readonly submit: Locator;

  constructor(page: Page) {
    super(page);
    this.messages = new MessagesComponent(page);
    this.username = page.getByRole('textbox', { name: 'Username' });
    this.password = page.getByLabel('Password');
    this.submit = page.getByRole('button', { name: 'Login' });
    this.readyLocator = this.submit;
  }

  async login({ username, password }: { username: string; password: string }): Promise<void> {
    await this.step(`Login como "${username}"`, async () => {
      await this.fill(this.username, username, 'usuario');
      await this.fill(this.password, password, 'password', { secret: true });
      await this.click(this.submit, 'boton Login');
    });
  }
}
