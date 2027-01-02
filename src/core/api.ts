import { APIResponse, expect, test } from '@playwright/test';
import type { ZodType } from 'zod';

const MAX_BODY = 500;

/** Comprueba el estado HTTP; si falla, el mensaje incluye URL y cuerpo de la respuesta (nunca cabeceras). */
export async function expectStatus(response: APIResponse, status: number): Promise<void> {
  await test.step(
    `Esperar HTTP ${status}`,
    async () => {
      if (response.status() === status) return;
      const body = (await response.text()).slice(0, MAX_BODY);
      expect(response.status(), `${response.url()} respondio: ${body}`).toBe(status);
    },
    { box: true }, // el error senala la linea del test, no la de este archivo
  );
}

/** Valida el cuerpo contra su contrato y lo devuelve tipado. */
export async function parseBody<T>(response: APIResponse, schema: ZodType<T>): Promise<T> {
  return test.step(
    'Validar contrato',
    async () => {
      const where = `${response.url()} (HTTP ${response.status()})`;
      const text = await response.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`${where} no devolvio JSON: ${text.slice(0, MAX_BODY)}`);
      }
      const result = schema.safeParse(json);
      if (!result.success) {
        const issues = result.error.issues
          .map((i) => `  - ${i.path.join('.') || '(raiz)'}: ${i.message}`)
          .join('\n');
        throw new Error(`${where} no cumple el contrato:\n${issues}`);
      }
      return result.data;
    },
    { box: true },
  );
}
