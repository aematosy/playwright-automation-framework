/** Cabecera de sesion, comun a todos los servicios. Sin token, la peticion va sin sesion. */
export const sessionHeaders = (token?: string): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {};
