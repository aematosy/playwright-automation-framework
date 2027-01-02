import { setTimeout } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import type { Page, TestInfo } from '@playwright/test';

type Node = { role?: string; name?: string; ref?: string; children?: unknown[] };
const MAX = 3;
const ENOUGH = 0.45;
const TIMEOUT = 3_000;
/** Las fuentes de iconos meten un caracter invisible en el nombre accesible. */
const ICONS = /[\uE000-\uF8FF]/g;

/** Localizador que no aparecio, tal como lo escribe Playwright en el error. */
function missingLocator(testInfo: TestInfo): string | undefined {
  for (const { message = '' } of testInfo.errors) {
    const text = stripVTControlCharacters(message);
    const found = /waiting for (.+?)(?: to be \w+)?$/m.exec(text) ?? /^\s*Locator:\s+(.+)$/m.exec(text);
    if (found && /element\(s\) not found|waiting for/.test(text)) return found[1].trim();
  }
  return undefined;
}

const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Parecido entre dos textos, de 0 a 1, por sus parejas de letras. */
function similarity(a: string, b: string): number {
  const pairs = (text: string) =>
    Array.from({ length: Math.max(text.length - 1, 0) }, (_, i) => text.slice(i, i + 2));
  const [left, right] = [pairs(words(a)), pairs(words(b))];
  if (!left.length || !right.length) return words(a) === words(b) ? 1 : 0;
  const rest = [...right];
  const common = left.filter((pair) => {
    const at = rest.indexOf(pair);
    if (at >= 0) rest.splice(at, 1);
    return at >= 0;
  }).length;
  return (2 * common) / (left.length + right.length);
}

function named(node: unknown): Required<Pick<Node, 'role' | 'name' | 'ref'>>[] {
  if (Array.isArray(node)) return node.flatMap(named);
  if (typeof node !== 'object' || node === null) return [];
  const { role, name, ref, children = [] } = node as Node;
  const clean = name?.replace(ICONS, '').trim();
  return [...(role && clean && ref ? [{ role, name: clean, ref }] : []), ...children.flatMap(named)];
}

/** Campos nativos y los hechos con ARIA. */
const FIELDS =
  'input, textarea, select, [contenteditable], [aria-valuetext], [aria-valuenow], ' +
  '[role=textbox], [role=searchbox], [role=combobox]';

/** Lo escrito o elegido en los campos, tal como lo recoge un nombre accesible: sin espacios repetidos. */
async function typedValues(page: Page): Promise<string[]> {
  const values = await Promise.all(
    page.frames().map((frame) =>
      frame.locator(FIELDS).evaluateAll((fields) =>
        fields.flatMap((field) => {
          if (field instanceof HTMLSelectElement)
            return [...field.selectedOptions].flatMap((o) => [o.label, o.text]);
          if (field instanceof HTMLInputElement)
            return /^(checkbox|radio|submit|button|reset|image)$/.test(field.type)
              ? []
              : [field.value, field.getAttribute('aria-valuetext') ?? ''];
          if (field instanceof HTMLTextAreaElement) return [field.value];
          return ['aria-valuetext', 'aria-valuenow']
            .map((name) => field.getAttribute(name) ?? '')
            .concat(field.textContent ?? '');
        }),
      ),
    ),
  );
  return values
    .flat()
    .map((value) => value.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Cuando un test falla porque no encuentra un elemento, adjunta los mas parecidos de la pantalla.
 * Solo es una pista para quien lo repare: el test sigue fallando, porque el cambio puede ser un defecto.
 */
export async function attachLocatorHints(page: Page, testInfo: TestInfo): Promise<void> {
  const missing = missingLocator(testInfo);
  if (!missing || page.isClosed()) return;
  // Un marco que nunca termina de cargar no debe alargar el test: sin respuesta a tiempo, no hay pista.
  const late = setTimeout(TIMEOUT, undefined, { ref: false });
  const body = await Promise.race([findHints(page, missing), late]);
  if (body) await testInfo.attach('localizadores-parecidos', { contentType: 'text/plain', body });
}

async function findHints(page: Page, missing: string): Promise<string | undefined> {
  const role = /getByRole\('(\w+)'/.exec(missing)?.[1];
  const literals = [...missing.matchAll(/(["'])((?:(?!\1).)+)\1/g)]
    .map((m) => m[2])
    .filter((text) => text !== role);
  const wanted = literals.at(-1)?.replace(/^\[[\w-]+="?|"?\]$/g, '');
  if (!wanted) return undefined;

  const elements = named(await page.ariaSnapshotJSON({ mode: 'ai', timeout: TIMEOUT }));
  // Si el elemento esta ahi, el fallo es otro: tapado, desactivado o lento.
  if (elements.some((e) => e.role === role && words(e.name) === words(wanted))) return undefined;
  const typed = await typedValues(page);
  const best = elements
    // Un nombre accesible puede incluir el valor de un campo de la misma etiqueta: no debe llegar al reporte.
    .filter((e) => !typed.some((value) => e.name.includes(value)))
    .map((e) => ({ ...e, score: similarity(e.name, wanted) + (e.role === role ? 0.25 : 0) }))
    .filter((e) => e.score >= ENOUGH)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX);
  const lines = [];
  for (const { role: found, name, ref } of best) {
    const byRole = page.getByRole(found as Parameters<Page['getByRole']>[0], { name });
    const locator = (await byRole.count()) === 1 ? byRole : await page.getByRef(ref).normalize();
    const line = `- ${found} "${name}": ${locator}`;
    // El localizador puede apoyarse en el nombre de otro elemento.
    // Playwright escapa las comillas del nombre: 'Don\'t share'.
    const names = [...String(locator).matchAll(/(?:name: |By(?!Role)\w+\()(['"])((?:\\.|(?!\1).)*)\1/g)].map(
      (m) => m[2].replace(/\\(.)/g, '$1'),
    );
    if (!typed.some((value) => names.some((text) => text.includes(value)))) lines.push(line);
  }
  if (!lines.length) return undefined;
  return [
    `No aparecio: ${missing}`,
    'Lo mas parecido en la pantalla:',
    ...lines,
    '',
    'Antes de cambiar el localizador, comprueba que el cambio de la interfaz es intencionado.',
  ].join('\n');
}
