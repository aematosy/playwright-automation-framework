import { APIRequestContext, APIResponse } from '@playwright/test';

/** `sort`, ej. "price,asc". `between`, ej. "price,1,100", incluye sus dos limites. */
export type ProductFilter = {
  page?: number;
  sort?: string;
  between?: string;
  by_category?: string;
  by_brand?: string;
  is_rental?: boolean;
};

/** Endpoints de /products. */
export class ProductsService {
  constructor(private readonly request: APIRequestContext) {}

  list(filter: ProductFilter = {}): Promise<APIResponse> {
    return this.request.get('products', { params: filter });
  }

  search(text: string): Promise<APIResponse> {
    return this.request.get('products/search', { params: { q: text } });
  }

  related(id: string): Promise<APIResponse> {
    return this.request.get(`products/${id}/related`);
  }
}
