import { APIRequestContext, APIResponse } from '@playwright/test';
import type { Order } from '../data/orders';
import { sessionHeaders } from './headers';

/** Endpoints de /invoices. Sin token, las peticiones van sin sesion. */
export class InvoicesService {
  private readonly headers: Record<string, string>;

  constructor(
    private readonly request: APIRequestContext,
    token?: string,
  ) {
    this.headers = sessionHeaders(token);
  }

  list(): Promise<APIResponse> {
    return this.request.get('invoices', { headers: this.headers });
  }

  get(id: string): Promise<APIResponse> {
    return this.request.get(`invoices/${id}`, { headers: this.headers });
  }

  /** Busca por texto, ej. la calle de facturacion. */
  search(text: string): Promise<APIResponse> {
    return this.request.get('invoices/search', { headers: this.headers, params: { q: text } });
  }

  /** Crea un pedido, que no se puede borrar. Acepta datos parciales para probar peticiones invalidas. */
  create(data: Partial<Order>): Promise<APIResponse> {
    return this.request.post('invoices', { headers: this.headers, data });
  }
}
