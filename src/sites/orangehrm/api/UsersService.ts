import { APIRequestContext, APIResponse } from '@playwright/test';
import type { UserData } from '../data/factories';

const PATH = 'api/v2/admin/users';
const ROLE_IDS = { Admin: 1, ESS: 2 };

export type Role = keyof typeof ROLE_IDS;

/** Al borrar un empleado, la aplicacion borra tambien su usuario. */
export class UsersService {
  constructor(private readonly request: APIRequestContext) {}

  list(): Promise<APIResponse> {
    return this.request.get(PATH, { params: { limit: 1 } });
  }

  get(id: number): Promise<APIResponse> {
    return this.request.get(`${PATH}/${id}`);
  }

  /** Crea un usuario activo con el rol ESS. */
  createEss(empNumber: number, { username, password }: UserData): Promise<APIResponse> {
    return this.request.post(PATH, {
      data: { username, password, status: true, userRoleId: ROLE_IDS.ESS, empNumber },
    });
  }

  /** Cambia el rol de un usuario activo sin tocar su clave. */
  changeRole(id: number, empNumber: number, username: string, role: Role): Promise<APIResponse> {
    return this.request.put(`${PATH}/${id}`, {
      data: {
        username,
        password: '', // obligatorio, aunque no se cambie
        changePassword: false,
        status: true,
        userRoleId: ROLE_IDS[role],
        empNumber,
      },
    });
  }
}
