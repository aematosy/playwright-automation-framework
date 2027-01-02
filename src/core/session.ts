import fs from 'node:fs';
import type { BrowserContext } from '@playwright/test';

export type SessionState = Awaited<ReturnType<BrowserContext['storageState']>>;

/** Lee una sesion guardada; undefined si todavia no existe. */
export function readSession(file: string): SessionState | undefined {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf-8')) as SessionState) : undefined;
}

/** Indica si la cookie de sesion seguira vigente durante los proximos `ms` milisegundos. */
export function isSessionValidFor(
  state: SessionState | undefined,
  cookieName: string,
  ms: number,
): state is SessionState {
  const cookie = state?.cookies.find((c) => c.name === cookieName);
  if (!cookie) return false;
  // expires = -1: cookie de sesion del navegador, sin fecha de caducidad.
  return cookie.expires === -1 || cookie.expires * 1000 > Date.now() + ms;
}
