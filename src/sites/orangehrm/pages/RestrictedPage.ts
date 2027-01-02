import { Locator, Page, expect } from '@playwright/test';

/** Respuesta de la aplicacion al abrir una pantalla sin permiso o sin sesion. */
export class RestrictedPage {
  private readonly message: Locator;

  constructor(private readonly page: Page) {
    this.message = page.getByText('Credential Required', { exact: true });
  }

  /** Abre una ruta relativa, como "./pim/viewEmployeeList", y devuelve el estado HTTP. */
  async visit(path: string): Promise<number | undefined> {
    return (await this.page.goto(path))?.status();
  }

  async expectDenied(): Promise<void> {
    await expect(this.message).toBeVisible();
  }
}
