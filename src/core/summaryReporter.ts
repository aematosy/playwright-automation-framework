import fs from 'node:fs';
import path from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase } from '@playwright/test/reporter';

const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

const nameOf = (t: TestCase) => `${path.relative('tests', t.location.file)}:${t.location.line} ${t.title}`;
const siteOf = (t: TestCase) => t.tags.find((tag) => tag.startsWith('@sitio-'))?.replace('@sitio-', '') ?? '';
/** Con los reintentos: es lo que costo el test, no su ultimo intento. */
const time = (t: TestCase) => t.results.reduce((ms, r) => ms + r.duration, 0);
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/**
 * Escribe summary.md, que separa los tests intermitentes de los estables.
 * El reporte unido lo publica ademas como resumen en GitHub Actions, para no repetirlo en cada job.
 */
export default class SummaryReporter implements Reporter {
  private config!: FullConfig;
  private suite!: Suite;

  constructor(private readonly options: { outputFile: string; merged?: boolean }) {}

  onBegin(config: FullConfig, suite: Suite): void {
    this.config = config;
    this.suite = suite;
  }

  onEnd(result: FullResult): void {
    const tests = this.suite.allTests();
    const by = (outcome: ReturnType<TestCase['outcome']>) => tests.filter((t) => t.outcome() === outcome);
    const [stable, flaky, failed, skipped] = [by('expected'), by('flaky'), by('unexpected'), by('skipped')];
    const { SITE, ENV, BASE_URL } = this.config.metadata;
    const duration = `**Duracion:** ${(result.duration / 1000).toFixed(1)} s`;

    const markdown = [
      `## Resultado: ${result.status}`,
      '',
      // Un reporte unido puede abarcar varios sitios: el de cada test se ve en su ruta.
      this.options.merged
        ? duration
        : `**Sitio:** ${SITE} · **Ambiente:** ${ENV} · **URL:** ${BASE_URL} · ${duration}`,
      '',
      '| Estables | Intermitentes | Fallidos | Omitidos |',
      '|---|---|---|---|',
      `| ${stable.length} | ${flaky.length} | ${failed.length} | ${skipped.length} |`,
      ...(this.options.merged ? this.bySite(tests) : []),
      ...this.table('Intermitentes: aprobaron solo tras reintentar', flaky),
      ...this.table('Fallidos', failed),
      ...this.slowest(tests),
      '',
    ].join('\n');

    fs.mkdirSync(path.dirname(this.options.outputFile), { recursive: true });
    fs.writeFileSync(this.options.outputFile, markdown);
    if (this.options.merged && process.env.GITHUB_STEP_SUMMARY)
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  }

  printsToStdio(): boolean {
    return false;
  }

  private bySite(tests: TestCase[]): string[] {
    const groups = new Map<string, TestCase[]>();
    for (const t of tests) {
      const key = `${siteOf(t)} | ${t.parent.project()?.name ?? ''}`;
      groups.set(key, [...(groups.get(key) ?? []), t]);
    }
    const count = (list: TestCase[], outcome: string) => list.filter((t) => t.outcome() === outcome).length;
    return [
      '',
      '### Por sitio y navegador',
      '',
      '| | Sitio | Proyecto | Estables | Intermitentes | Fallidos | Tiempo de tests |',
      '|---|---|---|---|---|---|---|',
      ...[...groups]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, list]) => {
          const [flaky, failed] = [count(list, 'flaky'), count(list, 'unexpected')];
          const icon = failed ? '❌' : flaky ? '⚠️' : '✅';
          return `| ${icon} | ${key} | ${count(list, 'expected')} | ${flaky} | ${failed} | ${seconds(list.reduce((ms, t) => ms + time(t), 0))} |`;
        }),
    ];
  }

  private slowest(tests: TestCase[]): string[] {
    const top = [...tests].sort((a, b) => time(b) - time(a)).slice(0, 5);
    if (!top.length) return [];
    return [
      '',
      '### Los mas lentos',
      '',
      '| Test | Sitio | Proyecto | Tiempo |',
      '|---|---|---|---|',
      ...top.map(
        (t) =>
          `| ${cell(nameOf(t))} | ${siteOf(t)} | ${t.parent.project()?.name ?? ''} | ${seconds(time(t))} |`,
      ),
    ];
  }

  private table(title: string, tests: TestCase[]): string[] {
    if (!tests.length) return [];
    return [
      '',
      `### ${title}`,
      '',
      '| Test | Proyecto | Intentos | Primer error |',
      '|---|---|---|---|',
      ...tests.map((t) => {
        // Los errores incluyen colores ANSI
        const error = (t.results.find((r) => r.error)?.error?.message ?? '').replace(/\u001b\[\d+m/g, '');
        return `| ${cell(nameOf(t))} | ${t.parent.project()?.name ?? ''} | ${t.results.length} | ${cell(error.split('\n')[0])} |`;
      }),
    ];
  }
}
