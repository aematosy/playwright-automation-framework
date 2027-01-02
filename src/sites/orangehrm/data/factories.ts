import { faker } from '@faker-js/faker';

export type EmployeeData = { firstName: string; lastName: string; employeeId: string };
export type UserData = { username: string; password: string };
export type CandidateData = { firstName: string; lastName: string; email: string; keywords: string };

/** Sufijo que distingue los datos de cada test: la demo es compartida. */
const suffix = () => faker.string.alphanumeric({ length: 8, casing: 'lower' });

/** Id propio: el que propone la aplicacion puede ocuparlo otra persona. */
export function buildEmployee(overrides: Partial<EmployeeData> = {}): EmployeeData {
  const id = suffix();
  return {
    firstName: `QA${id}`,
    lastName: `Prueba${id}`,
    employeeId: faker.string.numeric({ length: 9, allowLeadingZeros: false }),
    ...overrides,
  };
}

/** La clave cumple la politica de la aplicacion y no se deduce del nombre de usuario. */
export function buildUser(): UserData {
  return { username: `QAuser${suffix()}`, password: `Qa1!${faker.string.alphanumeric(16)}Z` };
}

export function buildCandidate(): CandidateData {
  const id = suffix();
  return {
    firstName: `QA${id}`,
    lastName: `Candidato${id}`,
    email: `qa${id}@example.com`,
    keywords: `qa${id}`,
  };
}

/** Empleado de una respuesta simulada: no tiene por que existir en la demo. */
const simulatedEmployee = (number: number) => ({
  empNumber: number,
  firstName: 'QA',
  middleName: '',
  lastName: `Permiso${number}`,
  employeeId: `${number}`,
  terminationId: null,
});

/** Respuesta de la lista de permisos con ese numero de filas, para simularla sin crear datos en la demo. */
export function buildLeaveList(rows: number) {
  const data = Array.from({ length: rows }, (_, index) => ({
    id: index + 1,
    dates: {
      fromDate: '2026-01-05',
      toDate: null,
      durationType: { id: 0, type: 'full_day' },
      startTime: null,
      endTime: null,
    },
    noOfDays: 1,
    leaveBalances: [
      {
        period: { startDate: '2026-01-01', endDate: '2026-12-31' },
        balance: { entitled: 10, used: 1, scheduled: 0, pending: 1, taken: 0, balance: 9 },
      },
    ],
    multiPeriod: false,
    leaveBreakdown: [{ id: 1, name: 'Pending Approval', lengthDays: 1 }],
    allowedActions: [{ action: 'CANCEL', name: 'Cancel' }],
    hasMultipleStatus: false,
    employee: simulatedEmployee(index + 1),
    leaveType: { id: 1, name: 'US - Personal', deleted: false },
    lastComment: null,
  }));
  return { data, meta: { total: rows }, rels: [] };
}

/** Publicaciones de Buzz del panel, todas del empleado 1. La primera lleva la foto 1. */
export function buildBuzzFeed(posts: number) {
  const data = Array.from({ length: posts }, (_, index) => ({
    id: index + 1,
    post: { id: index + 1 },
    liked: false,
    text: `Publicacion ${index + 1}`,
    employee: simulatedEmployee(1),
    stats: { numOfLikes: 0, numOfComments: 0, numOfShares: 0 },
    createdDate: '2026-01-05',
    createdTime: '10:00',
    originalPost: null,
    permission: { canUpdate: false, canDelete: false },
    ...(index === 0 ? { type: 'photo', photoIds: [1] } : { type: 'text' }),
  }));
  return { data, meta: { total: posts }, rels: [] };
}

/** Empleados de permiso hoy, en el panel: solo el empleado 1. */
export function buildEmployeesOnLeave() {
  const onLeave = {
    id: 1,
    date: '2026-01-05',
    lengthHours: 8,
    employee: simulatedEmployee(1),
    duration: 'full_day',
    endTime: null,
    startTime: null,
    leaveType: { id: 1, name: 'US - Personal', deleted: false },
  };
  return { data: [onLeave], meta: { total: 1, leavePeriodDefined: true }, rels: [] };
}

/** Datos de un grafico del panel, con todos los empleados en un mismo grupo. */
export function buildEmployeeDistribution(group: 'subunit' | 'location') {
  return {
    data: [{ [group]: { id: 1, name: 'QA' }, count: 1 }],
    meta: { otherEmployeeCount: 0, unassignedEmployeeCount: 0 },
    rels: [],
  };
}
