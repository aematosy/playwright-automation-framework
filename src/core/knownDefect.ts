import { test } from '@playwright/test';

// Los errores de Playwright llevan colores ANSI
const plain = (text: string) => text.replace(/\u001b\[\d+m/g, '');

/**
 * Documenta un defecto de la aplicacion: `check` describe el comportamiento correcto y hoy falla con `symptom`.
 * El test falla si el defecto se corrige o si `check` falla por otra causa.
 *
 * `symptom` debe ser lo que se recibe, ej. 'Received: "Error"'. El mensaje de Playwright incluye tambien el
 * localizador y lo esperado: un texto que aparezca ahi coincidiria con cualquier fallo.
 *
 * Se usa en lugar de `test.fail()`, que da por esperado cualquier error posterior, incluida la limpieza de datos.
 */
export async function knownDefect(
  reason: string,
  symptom: string | RegExp,
  check: () => Promise<void>,
): Promise<void> {
  test.info().annotations.push({ type: 'defecto conocido', description: reason });
  await test.step(
    `Defecto conocido: ${reason}`,
    async () => {
      try {
        await check();
      } catch (error) {
        const message = plain(error instanceof Error ? error.message : String(error));
        if (typeof symptom === 'string' ? message.includes(symptom) : symptom.test(message)) return;
        throw error;
      }
      throw new Error(
        `Parece corregido: "${reason}". Confirmalo y quita knownDefect para dejar la comprobacion.`,
      );
    },
    { box: true },
  );
}
