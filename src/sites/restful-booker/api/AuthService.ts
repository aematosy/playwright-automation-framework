import { APIRequestContext, APIResponse } from '@playwright/test';

export class AuthService {
  constructor(private readonly request: APIRequestContext) {}

  createToken(credentials: { username: string; password: string }): Promise<APIResponse> {
    return this.request.post('auth', { data: credentials });
  }
}
