import type { Page } from '@playwright/test';

/** Registra las peticiones de la pagina para comprobar lo que envia, o no envia, una accion. */
export class RequestLog {
  private readonly entries: string[] = [];

  constructor(page: Page) {
    page.on('request', (request) => {
      this.entries.push(`${request.method()} ${new URL(request.url()).pathname}`);
    });
  }

  /** @param path final de la ruta, sin parametros */
  count(method: 'GET' | 'POST' | 'PUT', path: string): number {
    return this.entries.filter((entry) => entry.startsWith(`${method} `) && entry.endsWith(path)).length;
  }
}
