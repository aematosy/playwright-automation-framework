import { APIRequestContext, APIResponse } from '@playwright/test';
import { Booking } from './models';

/**
 * Endpoints de /booking. Devuelve la respuesta sin validar para servir tambien a los casos negativos:
 * el test decide que estado y que contrato espera.
 */
export class BookingService {
  private readonly headers: Record<string, string>;

  constructor(
    private readonly request: APIRequestContext,
    token?: string,
  ) {
    this.headers = { Accept: 'application/json', ...(token ? { Cookie: `token=${token}` } : {}) };
  }

  find(filter: Partial<Pick<Booking, 'firstname' | 'lastname'>> = {}): Promise<APIResponse> {
    return this.request.get('booking', { headers: this.headers, params: filter });
  }

  get(id: number): Promise<APIResponse> {
    return this.request.get(`booking/${id}`, { headers: this.headers });
  }

  /** Acepta datos parciales para poder probar peticiones invalidas. */
  create(data: Partial<Booking>): Promise<APIResponse> {
    return this.request.post('booking', { headers: this.headers, data });
  }

  replace(id: number, data: Partial<Booking>): Promise<APIResponse> {
    return this.request.put(`booking/${id}`, { headers: this.headers, data });
  }

  update(id: number, data: Partial<Booking>): Promise<APIResponse> {
    return this.request.patch(`booking/${id}`, { headers: this.headers, data });
  }

  delete(id: number): Promise<APIResponse> {
    return this.request.delete(`booking/${id}`, { headers: this.headers });
  }
}
