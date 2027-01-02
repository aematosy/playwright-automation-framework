import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from '@core/BasePage';

/** Mas que los enlaces de la pagina: si no basta, Tab no mueve el foco. */
const MAX_TABS = 10;

/** La leyenda de cada figura, con un nombre y un enlace, solo se muestra con el raton encima. */
export class HoversPage extends BasePage {
  readonly path = '/hovers';
  protected readonly readyLocator: Locator;
  private readonly heading: Locator;
  private readonly figures: Locator;
  private readonly visibleNames: Locator;
  private readonly visibleLinks: Locator;
  private readonly footerLink: Locator;
  private readonly focused: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { name: 'Hovers' });
    // Sin rol ni nombre accesible, y las tres imagenes se llaman igual.
    this.figures = page.locator('.figure');
    // Por rol solo cuentan los visibles.
    this.visibleNames = this.figures.getByRole('heading');
    this.visibleLinks = this.figures.getByRole('link');
    // El primer enlace despues de las figuras.
    this.footerLink = page.getByRole('link', { name: 'Elemental Selenium' });
    this.focused = page.locator(':focus');
    this.readyLocator = this.heading;
  }

  async hoverFigure(user: string): Promise<void> {
    await this.step(`Pasar el raton por la figura de ${user}`, () =>
      this.figures.filter({ hasText: `name: ${user}` }).hover(),
    );
  }

  async hoverHeading(): Promise<void> {
    await this.step('Llevar el raton al titulo', () => this.heading.hover());
  }

  /** Avanza con Tab hasta el enlace de una figura o, si no se puede, hasta el primero del pie. */
  async tabToFigureOrFooter(): Promise<void> {
    await this.step('Recorrer la pagina con Tab', async () => {
      const destination = this.visibleLinks.or(this.footerLink).and(this.focused);
      // Safari en Mac salta los enlaces con Tab; se recorren con Opcion+Tab.
      const isMacWebKit =
        process.platform === 'darwin' && this.page.context().browser()?.browserType().name() === 'webkit';
      const key = isMacWebKit ? 'Alt+Tab' : 'Tab';
      for (let tabs = 0; tabs < MAX_TABS; tabs++) {
        await this.page.keyboard.press(key);
        if (await destination.count()) return;
      }
      throw new Error(`Con ${MAX_TABS} Tab, el foco no llego a una figura ni al pie de la pagina`);
    });
  }

  /** Comprueba que estan las figuras, aunque sus leyendas no se vean. */
  async expectFigures(users: string[]): Promise<void> {
    await expect(this.figures).toContainText(users.map((user) => `name: ${user}`));
  }

  async expectNoCaption(): Promise<void> {
    await expect(this.visibleNames, 'No debe verse ningun nombre').toHaveCount(0);
    await expect(this.visibleLinks, 'No debe verse ningun enlace').toHaveCount(0);
  }

  /** Comprueba que es la unica leyenda visible. */
  async expectOnlyCaption(user: string, profile: string): Promise<void> {
    await expect(this.visibleNames, `Nombre de ${user}`).toHaveText([`name: ${user}`]);
    await expect(this.visibleLinks, `Enlace de ${user}`).toHaveText(['View profile']);
    await expect(this.visibleLinks, `Destino del enlace de ${user}`).toHaveAttribute('href', profile);
  }

  async expectFocusOnCaption(): Promise<void> {
    await expect(this.focused).toHaveText('View profile');
    const figure = this.figures.filter({ has: this.focused });
    await expect(figure.getByRole('heading'), 'Nombre de la figura con el foco').toBeVisible();
  }
}
