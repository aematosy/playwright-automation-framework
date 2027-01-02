import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { MessagesComponent } from '../components/MessagesComponent';

/** Area privada: sin sesion, la aplicacion redirige al login. */
export class SecurePage extends BasePage {
  readonly path = '/secure';
  protected readonly readyLocator: Locator;
  readonly messages: MessagesComponent;
  private readonly title: Locator;
  private readonly logoutLink: Locator;

  constructor(page: Page) {
    super(page);
    this.messages = new MessagesComponent(page);
    this.title = page.getByRole('heading', { level: 2 });
    this.logoutLink = page.getByRole('link', { name: 'Logout' });
    this.readyLocator = this.logoutLink;
  }

  async logout(): Promise<void> {
    await this.click(this.logoutLink, 'Logout');
  }

  async expectTitle(title: string): Promise<void> {
    await expect(this.title).toHaveText(title);
  }

  async expectLoggedInAs(username: string): Promise<void> {
    await expect(this.page.getByText(`Logged in as ${username}`, { exact: true })).toBeVisible();
  }
}
