import { Locator, Page } from '@playwright/test';
import { BasePage } from '@core/BasePage';
import { HeaderComponent } from '../components/HeaderComponent';

/** Solo se abre con sesion: sin ella, la web lleva al login. */
export class AccountPage extends BasePage {
  readonly path = '/account';
  protected readonly readyLocator: Locator;
  readonly header: HeaderComponent;

  constructor(page: Page) {
    super(page);
    this.header = new HeaderComponent(page);
    this.readyLocator = page.getByRole('heading', { name: 'My account', level: 1 });
  }

  /** Abre la cuenta sin esperar a que cargue, para comprobar adonde lleva la web. */
  async visit(): Promise<void> {
    await this.step(`Ir a ${this.path}`, async () => {
      await this.page.goto(`.${this.path}`);
    });
  }
}
