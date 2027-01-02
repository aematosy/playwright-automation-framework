// Repite la grabacion en un navegador y comprueba a que elemento apunta cada localizador.
import { chromium } from '@playwright/test';

const TIMEOUT = 10_000;

export const build = (scope, chain) => chain.reduce((acc, [method, ...args]) => acc[method](...args), scope);

const inside = (page, frames) => frames.reduce((acc, frame) => acc.frameLocator(frame), page);

/** La grabacion puede incluir un iframe exterior que solo existia al grabar: prueba sin los primeros. */
async function reachableFrames(page, frames, selector) {
  const options = frames.map((_, i) => frames.slice(i));
  const deadline = Date.now() + TIMEOUT;
  while (options.length && Date.now() < deadline) {
    for (const option of options) {
      if ((await inside(page, option).locator(selector).count()) === 1) return option;
    }
    await page.waitForTimeout(200);
  }
  return frames;
}

/** Relacion de cada coincidencia de un localizador con el elemento grabado. */
async function relation(locator, target) {
  const kinds = await locator
    .evaluateAll(
      (elements, t) =>
        elements.map((e) => (e === t ? 'mismo' : e.contains(t) ? 'contiene' : t.contains(e) ? 'dentro' : '')),
      target,
    )
    .catch(() => []);
  return { count: kinds.length, kind: ['mismo', 'dentro', 'contiene'].find((k) => kinds.includes(k)) };
}

async function perform(page, target, action, secret) {
  const value = action.sensitive ? secret(action) : action.value;
  switch (action.action) {
    case 'click':
      return target.click();
    case 'doubleClick':
      return target.dblclick();
    case 'rightClick':
      return target.click({ button: 'right' });
    case 'type':
      return target.fill(String(value ?? ''));
    case 'set':
      return typeof action.checked === 'boolean'
        ? target.setChecked(action.checked)
        : target.fill(String(value));
    case 'select':
      return target.selectOption(String(value));
    case 'keyPress':
      return target.press(action.key);
    case 'hover':
      return target.hover();
    case 'scrollToElement':
      return target.scrollIntoViewIfNeeded();
    case 'assert':
      return undefined;
    default:
      throw new Error(`la accion "${action.action}" no se puede repetir automaticamente`);
  }
}

/** Anade a cada paso `live`. Si un paso no se puede repetir, los siguientes quedan sin comprobar. */
export async function verifyLive(steps, { startUrl, contextOptions, testIdAttribute, secret }) {
  const { selectors } = await import('@playwright/test');
  selectors.setTestIdAttribute(testIdAttribute);
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext(contextOptions);
    context.setDefaultTimeout(TIMEOUT);
    const page = await context.newPage();
    await page.goto(startUrl);
    for (const step of steps) {
      if (step.skip) continue;
      try {
        const { kind, value } = step.recorded;
        const selector = kind === 'xpath' ? `xpath=${value}` : value;
        step.frames = await reachableFrames(page, step.frames, selector);
        const scope = inside(page, step.frames);
        const target = scope.locator(selector);
        await target.waitFor({ state: 'attached' });
        const handle = await target.elementHandle();
        for (const known of step.known) {
          if (known.chain) known.live = await relation(build(page, known.chain), handle);
        }
        for (const option of step.suggestions) {
          option.live = await relation(build(scope, option.chain), handle);
        }
        step.live = 'comprobado';
        await perform(page, target, step.action, secret);
      } catch (error) {
        step.live = `no comprobado: ${error.message.split('\n')[0]}`;
        return step.live;
      }
    }
    return undefined;
  } finally {
    await browser.close();
  }
}
