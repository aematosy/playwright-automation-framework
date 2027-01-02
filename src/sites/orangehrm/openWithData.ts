import { Page, Response, expect } from '@playwright/test';
import { ZodType, z } from 'zod';
import { listOf } from './api/models';

/**
 * Abre una pagina y devuelve los datos de la primera respuesta que cumple `matches`.
 * Escucha desde antes de abrir, pero el plazo empieza con la pagina ya abierta: `waitForResponse`
 * contaria tambien la navegacion, que puede tardar mas que una accion.
 */
export async function openWithData<T>(
  page: Page,
  open: () => Promise<unknown>,
  matches: (response: Response) => boolean,
  item: ZodType<T>,
): Promise<T[]> {
  const responses: Response[] = [];
  const listener = (response: Response) => {
    if (matches(response)) responses.push(response);
  };
  page.on('response', listener);
  try {
    await open();
    // "no cargo": flow:verify no cuenta esta espera como una asercion del test.
    await expect
      .poll(() => responses.length, { message: 'la pagina no cargo: falta la respuesta con sus datos' })
      .toBeGreaterThan(0);
  } finally {
    page.off('response', listener);
  }
  const [response] = responses;
  const body = listOf(item).safeParse(await response.json().catch(() => undefined));
  if (!body.success) {
    throw new Error(
      `${response.url()} (HTTP ${response.status()}) no devolvio los datos de la pagina:\n${z.prettifyError(body.error)}`,
    );
  }
  return body.data.data;
}
