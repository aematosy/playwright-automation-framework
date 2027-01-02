import { APIRequestContext, APIResponse } from '@playwright/test';
import { sessionHeaders } from './headers';

/** Endpoints de /favorites. Sin token, las peticiones van sin sesion. */
export class FavoritesService {
  private readonly headers: Record<string, string>;

  constructor(
    private readonly request: APIRequestContext,
    token?: string,
  ) {
    this.headers = sessionHeaders(token);
  }

  list(): Promise<APIResponse> {
    return this.request.get('favorites', { headers: this.headers });
  }

  add(productId: string): Promise<APIResponse> {
    return this.request.post('favorites', { headers: this.headers, data: { product_id: productId } });
  }

  /** Usa el id del favorito, no el del producto. */
  remove(id: string): Promise<APIResponse> {
    return this.request.delete(`favorites/${id}`, { headers: this.headers });
  }
}
