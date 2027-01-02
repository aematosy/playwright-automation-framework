import { APIRequestContext, APIResponse } from '@playwright/test';
import { sessionHeaders } from './headers';

/** Endpoints de /reports, solo para administradores. */
export class ReportsService {
  private readonly headers: Record<string, string>;

  constructor(
    private readonly request: APIRequestContext,
    token?: string,
  ) {
    this.headers = sessionHeaders(token);
  }

  totalSalesPerCountry(): Promise<APIResponse> {
    return this.request.get('reports/total-sales-per-country', { headers: this.headers });
  }
}
