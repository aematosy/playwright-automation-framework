import { APIRequestContext, APIResponse } from '@playwright/test';
import type { EmployeeData } from '../data/factories';

const PATH = 'api/v2/pim/employees';

/** Altas y borrados correctos responden 200; un empleado inexistente, 422. */
export class EmployeesService {
  constructor(private readonly request: APIRequestContext) {}

  list(): Promise<APIResponse> {
    return this.request.get(PATH, { params: { limit: 1 } });
  }

  /** Busca el Employee Id exacto, tambien entre los empleados que ya no estan activos. */
  findByEmployeeId(employeeId: string): Promise<APIResponse> {
    return this.request.get(PATH, { params: { employeeId, includeEmployees: 'currentAndPast' } });
  }

  create(data: EmployeeData): Promise<APIResponse> {
    return this.request.post(PATH, { data: { middleName: '', empPicture: null, ...data } });
  }

  personalDetails(empNumber: number): Promise<APIResponse> {
    return this.request.get(`${PATH}/${empNumber}/personal-details`);
  }

  /** Los campos que no se indican quedan vacios, como al guardar la pantalla de un empleado recien creado. */
  updatePersonalDetails(empNumber: number, data: EmployeeData): Promise<APIResponse> {
    return this.request.put(`${PATH}/${empNumber}/personal-details`, {
      data: {
        middleName: '',
        otherId: '',
        drivingLicenseNo: '',
        drivingLicenseExpiredDate: null,
        gender: null,
        birthday: null,
        ...data,
      },
    });
  }

  delete(empNumbers: number[]): Promise<APIResponse> {
    return this.request.delete(PATH, { data: { ids: empNumbers } });
  }
}
