import { APIRequestContext, APIResponse } from '@playwright/test';

/** Endpoints de /carts. Son publicos: basta conocer el id del carrito. */
export class CartsService {
  constructor(private readonly request: APIRequestContext) {}

  create(): Promise<APIResponse> {
    return this.request.post('carts');
  }

  get(id: string): Promise<APIResponse> {
    return this.request.get(`carts/${id}`);
  }

  /** Suma unidades a las que ya tenga el carrito. */
  add(id: string, productId: string, quantity: number): Promise<APIResponse> {
    return this.request.post(`carts/${id}`, { data: { product_id: productId, quantity } });
  }

  /** Cambia las unidades de un producto que ya esta en el carrito. */
  setQuantity(id: string, productId: string, quantity: number): Promise<APIResponse> {
    return this.request.put(`carts/${id}/product/quantity`, { data: { product_id: productId, quantity } });
  }

  removeProduct(id: string, productId: string): Promise<APIResponse> {
    return this.request.delete(`carts/${id}/product/${productId}`);
  }

  delete(id: string): Promise<APIResponse> {
    return this.request.delete(`carts/${id}`);
  }
}
