import fs from 'node:fs';
import type {
  FullConfig,
  Reporter,
  TestCase,
  TestError,
  TestResult,
  TestStep,
} from '@playwright/test/reporter';
import { env } from './env';

type Attachment = TestResult['attachments'][number];

/** Cabeceras que Playwright escribe en el error cuando una peticion API no llega a completarse. */
const AUTH_HEADERS =
  /\b((?:set-)?cookie|(?:proxy-)?authorization|(?:x-)?api-key|x-(?:auth|access|csrf)-token)(\s*:\s*)[^\r\n]+/gi;
const AUTH_KEY = /^((set-)?cookie|(proxy-)?authorization|(x-)?api-key|x-(auth|access|csrf)-token)$/i;

const SECRET_NAME = /PASSWORD|PASSWD|SECRET|TOKEN|(API|ACCESS|PRIVATE)_?KEY|CREDENTIAL/i;
/** Por debajo de esta longitud un valor podria aparecer en textos que no son secretos. */
const MIN_LENGTH = 6;

/** Valores de las variables que son secretas por su nombre, por SECRET_VARS o por ir en EXTRA_HEADERS. */
function secretValues(): string[] {
  const declared = ['APP_PASSWORD', 'HTTP_PASSWORD', 'PROXY_PASSWORD', ...env.SECRET_VARS];
  const found = Object.entries(process.env)
    .filter(([name]) => name !== 'SECRET_VARS' && SECRET_NAME.test(name))
    .map(([, value]) => value ?? '');
  const isSafeToSearch = (value: string) => value.length >= MIN_LENGTH && !/^\d+$/.test(value);
  const values = [
    ...declared.map((name) => process.env[name] ?? '').filter(Boolean),
    ...[...found, ...Object.values(env.EXTRA_HEADERS ?? {})].filter(isSafeToSearch),
  ];
  // Los logs muestran el valor tal cual, escapado como JSON o codificado en una URL.
  const variants = values.flatMap((v) => [v, JSON.stringify(v).slice(1, -1), encodeURIComponent(v)]);
  // Los largos primero: uno corto podria partir a otro que lo contiene.
  return [...new Set(variants)].sort((a, b) => b.length - a.length);
}

/**
 * Reemplaza los secretos del entorno y las cabeceras de autenticacion por *** en pasos, errores y adjuntos de texto.
 * Playwright incluye esos valores en los logs y no ofrece forma nativa de ocultarlos.
 * Debe ser el PRIMER reporter: los siguientes reciben los mismos objetos ya censurados.
 * No cubre los traces: los tests que escriben credenciales deben usar `trace: 'off'`.
 */
export default class RedactReporter implements Reporter {
  private readonly secrets = secretValues();
  private config!: FullConfig;

  onBegin(config: FullConfig): void {
    this.config = config;
  }

  /** results.json copia `use`, con credenciales, cabeceras y proxy. Se censura al final: los tests ya no lo usan. */
  onEnd(): void {
    for (const project of this.config.projects) {
      project.use = this.redactParams(project.use) as typeof project.use;
    }
  }

  onStepBegin(_test: TestCase, _result: TestResult, step: TestStep): void {
    step.title = this.redact(step.title);
    // El reporter blob guarda los parametros de cada accion, no solo el titulo.
    if (step.params) step.params = this.redactParams(step.params) as TestStep['params'];
  }

  onStepEnd(_test: TestCase, _result: TestResult, step: TestStep): void {
    step.title = this.redact(step.title);
    this.redactError(step.error);
    step.attachments.forEach((a) => this.redactAttachment(a));
  }

  onTestEnd(_test: TestCase, result: TestResult): void {
    result.errors.forEach((e) => this.redactError(e));
    this.redactError(result.error);
    result.attachments.forEach((a) => this.redactAttachment(a));
  }

  printsToStdio(): boolean {
    return false;
  }

  private redact(text: string): string {
    const withoutHeaders = text.replace(AUTH_HEADERS, '$1$2***');
    return this.secrets.reduce((acc, secret) => acc.replaceAll(secret, '***'), withoutHeaders);
  }

  private redactParams(value: unknown, key = ''): unknown {
    if (typeof value === 'string') return AUTH_KEY.test(key) ? '***' : this.redact(value);
    if (Array.isArray(value)) return value.map((item) => this.redactParams(item, key));
    if (value === null || typeof value !== 'object' || Buffer.isBuffer(value)) return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, this.redactParams(v, k)]));
  }

  private redactError(error?: TestError): void {
    if (!error) return;
    for (const key of ['message', 'stack', 'snippet', 'value'] as const) {
      const text = error[key];
      if (text) error[key] = this.redact(text);
    }
    this.redactError(error.cause);
  }

  private redactAttachment(attachment: Attachment): void {
    if (!/^text\/|json|xml/.test(attachment.contentType)) return;
    if (attachment.body) attachment.body = Buffer.from(this.redact(attachment.body.toString('utf-8')));
    if (attachment.path && fs.existsSync(attachment.path)) {
      const original = fs.readFileSync(attachment.path, 'utf-8');
      const redacted = this.redact(original);
      if (redacted !== original) fs.writeFileSync(attachment.path, redacted);
    }
  }
}
