import { APIRequestContext, APIResponse } from '@playwright/test';

export class StoreService {
  constructor(private readonly request: APIRequestContext) {}

  product(id: number): Promise<APIResponse> {
    return this.request.get(`products/${id}`);
  }

  order(productId: number): Promise<APIResponse> {
    return this.request.post('orders', { data: { productId } });
  }
}
