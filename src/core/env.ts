import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';

const root = path.resolve(__dirname, '../..');
const PROJECTS = ['chromium', 'firefox', 'webkit', 'mobile', 'iphone'] as const;

/** La barra final conserva la subruta: con https://x.com/app/ una ruta relativa sigue dentro de /app/. */
const baseUrl = z
  .string()
  .url()
  .transform((value) => {
    const url = new URL(value);
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return url.href;
  });
const flag = (byDefault: 'true' | 'false') =>
  z
    .enum(['true', 'false'])
    .default(byDefault)
    .transform((v) => v === 'true');
const ms = z.coerce.number().int().positive();
const list = z.string().transform((v) => v.split(',').map((item) => item.trim()));

/** Texto JSON que se valida con otro esquema. */
const json = <T extends z.ZodType>(example: string, inner: T) =>
  z
    .string()
    .transform((value, ctx) => {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        ctx.addIssue({ code: 'custom', message: `debe ser JSON, ej. ${example}` });
        return z.NEVER;
      }
    })
    .pipe(inner);

const schema = z.object({
  // Aplicacion
  SITE: z.string(),
  ENV: z.string().optional(),
  BASE_URL: baseUrl,
  API_URL: baseUrl.optional(),
  APP_USERNAME: z.string().optional(),
  APP_PASSWORD: z.string().optional(),
  // Red
  HTTP_USERNAME: z.string().optional(),
  HTTP_PASSWORD: z.string().optional(),
  EXTRA_HEADERS: json('{"X-Tenant":"demo"}', z.record(z.string(), z.string())).optional(),
  PROXY_SERVER: z.string().optional(),
  PROXY_BYPASS: z.string().optional(),
  PROXY_USERNAME: z.string().optional(),
  PROXY_PASSWORD: z.string().optional(),
  IGNORE_HTTPS_ERRORS: flag('false'),
  DISABLE_HTTP2: flag('false'),
  // Navegador
  BROWSERS: list.pipe(z.array(z.enum(PROJECTS))).default([...PROJECTS]),
  MOBILE_DEVICE: z.string().default('Pixel 7'),
  IPHONE_DEVICE: z.string().default('iPhone 15'),
  MOBILE_GREP: z.string().default('@smoke'),
  BROWSER_HEADLESS: flag('true'),
  VIEWPORT: z
    .string()
    .regex(/^\d+x\d+$/, 'debe tener la forma 1366x768')
    .transform((value) => {
      const [width, height] = value.split('x').map(Number);
      return { width, height };
    })
    .optional(),
  LOCALE: z.string().optional(),
  TIMEZONE: z.string().optional(),
  TEST_ID_ATTRIBUTE: z.string().default('data-testid'),
  // Apps nativas: se ejecutan solo las plataformas que se pidan
  NATIVE: list.pipe(z.array(z.enum(['android', 'ios']))).default([]),
  APPIUM_URL: baseUrl.default('http://127.0.0.1:4723/'),
  ANDROID_APP: z.string().optional(),
  ANDROID_DEVICE: z.string().optional(),
  IOS_APP: z.string().optional(),
  IOS_DEVICE: z.string().optional(),
  /** Necesaria si Xcode es mas nuevo que el simulador instalado, ej. 27.2. */
  IOS_VERSION: z.string().optional(),
  NATIVE_CAPABILITIES: json(
    '{"appium:language":"en"}',
    z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  ).optional(),
  /** La primera vez, iOS compila su agente y puede tardar varios minutos. */
  NATIVE_START_TIMEOUT: ms.default(300_000),
  // Ejecucion
  TEST_TIMEOUT: ms.default(60_000),
  ACTION_TIMEOUT: ms.default(10_000),
  NAVIGATION_TIMEOUT: ms.default(30_000),
  EXPECT_TIMEOUT: ms.default(7_000),
  WORKERS: ms.optional(),
  RETRIES: z.coerce.number().int().min(0).optional(),
  /** Orden que arranca la aplicacion en este equipo; los tests esperan a que BASE_URL responda. */
  WEB_SERVER: z.string().optional(),
  PERFORMANCE: flag('false'),
  PERFORMANCE_HOSTS: list.default([]),
  SOAK_SECONDS: ms.default(30),
  // Las letras se dibujan distinto en cada sistema: las capturas de referencia son del Linux del CI.
  VISUAL: flag(process.env.CI && process.platform === 'linux' ? 'true' : 'false'),
  // Reportes
  TRACE: z.enum(['on', 'off', 'retain-on-failure', 'on-first-retry']).default('retain-on-failure'),
  SECRET_VARS: list.default([]),
});

/** Una variable vacia (p. ej. un secreto de CI sin definir) cuenta como ausente. */
function dropEmpty(): void {
  for (const key of Object.keys(schema.shape)) {
    if (process.env[key] === '') delete process.env[key];
  }
}

/** Carga un archivo sin pisar valores previos. */
function loadEnvFile(file: string): void {
  dotenv.config({ path: file, override: false, quiet: true });
  dropEmpty();
}

function loadEnvFiles(): void {
  dropEmpty();
  loadEnvFile(path.join(root, '.env'));
  const { SITE: site, ENV: envName } = process.env;
  if (!site) {
    const sites = fs
      .readdirSync(path.join(root, 'env'))
      .filter((file) => /^[^.]+\.env$/.test(file))
      .map((file) => file.replace('.env', ''));
    throw new Error(`Falta SITE: indica que aplicacion probar (${sites.join(', ')}), ej. en .env`);
  }
  if (envName) {
    const file = path.join(root, 'env', `${site}.${envName}.env`);
    // Sin este control se usaria en silencio la BASE_URL de otro ambiente.
    if (!fs.existsSync(file)) {
      throw new Error(
        `ENV=${envName} no existe para SITE=${site}: falta el archivo env/${site}.${envName}.env`,
      );
    }
    loadEnvFile(file);
  }
  loadEnvFile(path.join(root, 'env', `${site}.env`));
}

loadEnvFiles();

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Configuracion de entorno invalida (SITE=${process.env.SITE}):\n${issues}`);
}

export const env = parsed.data;
export const apiUrl = env.API_URL ?? env.BASE_URL;
export const authFile = path.join(root, '.auth', `${env.SITE}.json`);

/** Lee una variable propia del sitio, ej. requiredEnv('API_KEY'). Falla con un mensaje claro si no esta definida. */
export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta ${name} para SITE=${env.SITE} (.env local o secretos de CI)`);
  return value;
}

/** Credenciales del usuario principal del sitio. */
export function appCredentials(): { username: string; password: string } {
  return { username: requiredEnv('APP_USERNAME'), password: requiredEnv('APP_PASSWORD') };
}

/** Autenticacion basica del navegador, limitada al origen indicado para no enviarla a terceros. */
export function httpCredentials(url: string) {
  if (!env.HTTP_USERNAME) return undefined;
  return {
    username: env.HTTP_USERNAME,
    password: requiredEnv('HTTP_PASSWORD'),
    origin: new URL(url).origin,
  };
}
