import { Page, expect, test } from '@playwright/test';

/**
 * Compara la pagina completa con su captura de referencia, `tests/<sitio>/capturas/<proyecto>-<sistema>/<name>.png`.
 *
 * Llamala con la pagina ya cargada, en tests con la etiqueta @visual. Es una asercion "soft": si cambian
 * varias paginas de un mismo flujo, el reporte las muestra todas.
 */
export async function expectSameLook(page: Page, name: string): Promise<void> {
  await test.step(
    `Comparar con la captura "${name}"`,
    async () => {
      // Una imagen a medio cargar o rota acabaria en la referencia.
      await expect
        .poll(
          () =>
            page
              .locator('img')
              .evaluateAll((images: HTMLImageElement[]) =>
                images.filter((image) => !image.complete || !image.naturalWidth).map((image) => image.src),
              ),
          { message: 'imagenes sin cargar' },
        )
        .toEqual([]);
      await expect.soft(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
    },
    { box: true },
  );
}
