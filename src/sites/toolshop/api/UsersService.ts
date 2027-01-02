import { APIRequestContext, APIResponse } from '@playwright/test';
import { sessionHeaders } from './headers';

/** Endpoints de /users. Sin token, las peticiones van sin sesion. */
export class UsersService {
  private readonly headers: Record<string, string>;

  constructor(
    private readonly request: APIRequestContext,
    token?: string,
  ) {
    this.headers = sessionHeaders(token);
  }

  login({ username, password }: { username: string; password: string }): Promise<APIResponse> {
    return this.request.post('users/login', { data: { email: username, password } });
  }

  me(): Promise<APIResponse> {
    return this.request.get('users/me', { headers: this.headers });
  }

  /** Solo para administradores. */
  list(): Promise<APIResponse> {
    return this.request.get('users', { headers: this.headers });
  }
}
