import { Locator, Page, expect, test } from '@playwright/test';

/** Ruta dentro de BASE_URL, aunque la aplicacion viva en una subruta. */
const insideBase = (path: string) => (/^https?:/.test(path) ? path : `./${path.replace(/^\/+/, '')}`);

/**
 * Clase base de todas las paginas. Encapsula acciones comunes con `test.step`
 * para que cada accion aparezca en los reportes (HTML / Allure / trace).
 */
export abstract class BasePage {
  /** Ruta relativa a BASE_URL. */
  abstract readonly path: string;
  /** Locator que garantiza que la pagina cargo. */
  protected abstract readonly readyLocator: Locator;

  constructor(protected readonly page: Page) {}

  protected step<T>(title: string, body: () => Promise<T>): Promise<T> {
    return test.step(title, body, { box: true });
  }

  async open(): Promise<this> {
    await this.step(`Abrir ${this.constructor.name} (${this.path})`, async () => {
      await this.page.goto(insideBase(this.path));
      await this.waitUntilLoaded();
    });
    return this;
  }

  async waitUntilLoaded(): Promise<this> {
    await expect(this.readyLocator, `${this.constructor.name} no cargo`).toBeVisible();
    return this;
  }

  async click(target: Locator, name = 'elemento'): Promise<void> {
    await this.step(`Click en ${name}`, () => target.click());
  }

  async fill(target: Locator, value: string, name = 'campo', opts: { secret?: boolean } = {}): Promise<void> {
    const shown = opts.secret ? '***' : value;
    await this.step(`Escribir "${shown}" en ${name}`, () => target.fill(value));
  }

  async selectOption(target: Locator, value: string, name = 'lista'): Promise<void> {
    await this.step(`Seleccionar "${value}" en ${name}`, async () => {
      await target.selectOption(value);
    });
  }

  async textOf(target: Locator): Promise<string> {
    return ((await target.textContent()) ?? '').trim();
  }

  async texts(target: Locator): Promise<string[]> {
    return (await target.allTextContents()).map((t) => t.trim());
  }

  async expectUrl(pattern: string | RegExp): Promise<void> {
    await expect(this.page).toHaveURL(pattern);
  }
}
