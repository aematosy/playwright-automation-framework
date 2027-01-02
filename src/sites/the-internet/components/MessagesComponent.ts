import { Page, expect } from '@playwright/test';
import { BaseComponent } from '@core/BaseComponent';

/** Aviso que la aplicacion muestra arriba tras iniciar o cerrar sesion. */
export class MessagesComponent extends BaseComponent {
  constructor(page: Page) {
    super(page, page.getByRole('region', { name: 'Messages' }));
  }

  /** Compara por contenido: la region incluye tambien un icono y el enlace de cerrar. */
  async expectMessage(message: string): Promise<void> {
    await expect(this.root).toContainText(message);
  }
}
