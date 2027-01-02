import { APIRequestContext, APIResponse } from '@playwright/test';

/** Direccion que corresponde a un codigo postal. */
export class PostcodeService {
  constructor(private readonly request: APIRequestContext) {}

  lookup(params: { country: string; postcode: string; house_number: string }): Promise<APIResponse> {
    return this.request.get('postcode-lookup', { params });
  }
}
