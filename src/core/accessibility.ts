import { AxeBuilder } from '@axe-core/playwright';
import { Page, expect, test } from '@playwright/test';

/** Niveles A y AA de WCAG 2.0, 2.1 y 2.2. */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Problemas ya conocidos de una pagina: regla de axe y elementos afectados.
 * - Un numero, si siempre son los mismos.
 * - `{ selector }`, si dependen de los datos, ej. uno por fila: deben fallar todos los elementos
 *   que coinciden en ese momento, que pueden ser 0, y ninguno mas.
 * - `'variable'`, si ningun selector los distingue; no detecta elementos nuevos.
 */
export type KnownViolations = Record<string, number | 'variable' | { selector: string }>;

/** Mas que EXPECT_TIMEOUT: axe recorre toda la pagina, y en una maquina lenta un solo analisis tarda varios segundos. */
const ANALYSIS_TIMEOUT = 20_000;

type FailingElements = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number]['nodes'];

/**
 * Compara los elementos que incumplen una regla con los del selector, uno a uno: solo con el total,
 * uno nuevo compensaria a uno corregido. Devuelve lo esperado o, si no coinciden, las diferencias.
 */
async function compareWithSelector(page: Page, expected: { selector: string }, nodes: FailingElements) {
  const failing = nodes.map(({ target }) => ({
    name: target.join(' > '),
    // Dentro de un iframe o de Shadow DOM hay varios tramos: no se localiza y cuenta como ajeno.
    css: target.length === 1 && typeof target[0] === 'string' ? target[0] : null,
  }));
  const differences = await page.locator(expected.selector).evaluateAll((elements: Element[], failing) => {
    const found = failing.map(({ name, css }) => ({ name, element: css && document.querySelector(css) }));
    return {
      'con el problema y fuera del selector': found
        .filter(({ element }) => !element || !elements.includes(element))
        .map(({ name }) => name),
      'del selector y sin el problema': elements
        .filter((element) => !found.some((other) => other.element === element))
        .map((element) => (element.cloneNode() as Element).outerHTML),
    };
  }, failing);
  return Object.values(differences).some((list) => list.length) ? { ...expected, ...differences } : expected;
}

/**
 * Comprueba con axe que la pagina no tiene problemas de accesibilidad distintos de los conocidos.
 * Tambien falla si uno conocido disminuye o desaparece, para que la lista se actualice.
 *
 * Llamala con la pagina ya cargada. Solo cubre lo que se puede detectar de forma automatica.
 */
export async function expectAccessible(page: Page, known: KnownViolations = {}): Promise<void> {
  await test.step(
    'Comprobar accesibilidad (WCAG A y AA)',
    async () => {
      for (const [rule, elements] of Object.entries(known)) {
        test.info().annotations.push({
          type: 'defecto conocido',
          description: `accesibilidad: ${rule} (${typeof elements === 'object' ? elements.selector : elements})`,
        });
      }

      let details = 'El analisis no termino';
      const analyze = async () => {
        const { violations, passes } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        // Sin reglas aprobadas no se ha analizado nada, ej. una pagina en blanco.
        if (!violations.length && !passes.length) throw new Error('axe no analizo ningun elemento');
        details = violations
          .map(({ id, impact, help, helpUrl, nodes }) =>
            [
              `${id} (${impact}): ${help}. ${nodes.length} elemento(s)`,
              ...nodes.map(({ target }) => `  - ${target.join(' > ')}`),
              `  ${helpUrl}`,
            ].join('\n'),
          )
          .join('\n\n');
        const found: Record<string, unknown> = Object.fromEntries(
          violations.map(({ id, nodes }) => [id, known[id] === 'variable' ? 'variable' : nodes.length]),
        );
        // Tambien las reglas sin problemas: con 0 elementos es lo correcto; con alguno, se han corregido.
        for (const [id, expected] of Object.entries(known)) {
          if (typeof expected !== 'object') continue;
          const nodes = violations.find((violation) => violation.id === id)?.nodes ?? [];
          found[id] = await compareWithSelector(page, expected, nodes);
        }
        return found;
      };

      try {
        // Con reintento: una animacion o un dato que llega tarde cambian el resultado.
        await expect
          .poll(analyze, { message: 'problemas de accesibilidad por regla', timeout: ANALYSIS_TIMEOUT })
          .toEqual(known);
      } catch (error) {
        await test
          .info()
          .attach('accesibilidad', { body: details || 'Sin problemas', contentType: 'text/plain' });
        throw error;
      }
    },
    { box: true },
  );
}
