// Cuenta las aserciones de cada test para detectar los que solo comprueban que las paginas cargan.
import fs from 'node:fs';

/** BasePage.waitUntilLoaded usa este mensaje: demuestra que hubo navegacion, no un resultado de negocio. */
const PAGE_LOADED = / no cargo\b/;

/** Comprobaciones de src/core/api.ts: solo aparecen como `expect` cuando fallan. */
const API_CHECK = /^(Esperar HTTP \d+|Validar contrato)$/;

const isResult = ({ category, title }) =>
  (category === 'expect' && !PAGE_LOADED.test(title)) || API_CHECK.test(title);

const count = (steps) =>
  steps.reduce((total, step) => total + (isResult(step) ? 1 : 0) + count(step.steps), 0);

export default class AssertionReporter {
  results = {};

  onTestEnd(test, result) {
    if (test.parent.project()?.name === 'setup') return;
    this.results[test.title] = Math.max(this.results[test.title] ?? 0, count(result.steps));
  }

  onEnd() {
    fs.writeFileSync(process.env.ASSERTIONS_FILE, JSON.stringify(this.results));
  }

  printsToStdio() {
    return false;
  }
}
