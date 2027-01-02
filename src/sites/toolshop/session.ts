import type { APIRequestContext } from '@playwright/test';
import { expectStatus, parseBody } from '@core/api';
import { env, requiredEnv } from '@core/env';
import type { SessionState } from '@core/session';
import { UsersService } from './api/UsersService';
import { tokenSchema, tokenTimesSchema } from './api/models';

/** La web guarda su sesion en localStorage, no en una cookie: un JWT que dura 5 minutos. */
const TOKEN_KEY = 'auth-token';

/** Estado del navegador de un visitante. Los tests lo piden con la opcion `visitor`. */
export const NO_SESSION = { cookies: [], origins: [] };

/** Cliente de prueba. Con nombres propios: en .env, APP_USERNAME valdria para todos los sitios. */
export const customerCredentials = () => ({
  username: requiredEnv('TOOLSHOP_USERNAME'),
  password: requiredEnv('TOOLSHOP_PASSWORD'),
});

/** Inicia sesion por API con el cliente de prueba y devuelve el estado que tendria el navegador. */
export async function authenticate(request: APIRequestContext): Promise<SessionState> {
  const response = await new UsersService(request).login(customerCredentials());
  await expectStatus(response, 200);
  const { access_token: value } = await parseBody(response, tokenSchema);
  return {
    cookies: [],
    origins: [{ origin: new URL(env.BASE_URL).origin, localStorage: [{ name: TOKEN_KEY, value }] }],
  };
}

/** Token de una sesion guardada; undefined si no hay. */
export const tokenOf = (state?: SessionState) =>
  state?.origins.flatMap((origin) => origin.localStorage).find((item) => item.name === TOKEN_KEY)?.value;

const HOUR = 3_600_000;
/** El reinicio de datos de cada hora en punto termina antes de este margen. */
const RESET_MARGIN = 60_000;

/** Indica si el token es posterior al ultimo reinicio de datos, que los anula, y seguira vigente durante `ms`. */
export function isTokenValidFor(state: SessionState | undefined, ms: number): state is SessionState {
  const token = tokenOf(state);
  if (!token) return false;
  const payload: unknown = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  const { iat, exp } = tokenTimesSchema.parse(payload);
  const now = Date.now();
  const lastReset = Math.floor(now / HOUR) * HOUR + RESET_MARGIN;
  return exp * 1000 > now + ms && iat * 1000 >= lastReset;
}

/** Devuelve la primera sesion que siga vigente durante `ms` o, si no hay ninguna, inicia otra. */
export async function validSession(
  known: (SessionState | undefined)[],
  ms: number,
  request: APIRequestContext,
): Promise<SessionState> {
  return known.find((state) => isTokenValidFor(state, ms)) ?? authenticate(request);
}
