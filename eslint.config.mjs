import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';
import architecture from './scripts/lint/architecture.mjs';

// Unica fuente de etiquetas validas; su significado esta en docs/COMMANDS.md.
const allowedTags = [
  // Suite
  '@smoke',
  '@critical',
  '@regression',
  // Tipo
  '@api',
  '@e2e',
  '@integration',
  '@negative',
  '@a11y',
  '@visual',
  '@performance',
  '@links',
  '@native',
  // Dominio
  '@auth',
  '@shop',
];

const noLeadingSlash = ['Literal[value=/^\\u002F/]', 'TemplateLiteral[quasis.0.value.raw=/^\\u002F/]'].map(
  (argument) => ({
    selector: `CallExpression[callee.property.name=/^(goto|get|post|put|patch|delete|head)$/] > ${argument}.arguments:first-child`,
    message: 'Sin barra inicial: "/ruta" sale de BASE_URL si la app vive en una subruta.',
  }),
);

export default tseslint.config(
  {
    ignores: [
      'node_modules',
      'playwright-report',
      'allure-results',
      'allure-report',
      'test-results',
      'reports',
      'blob-report',
      '.auth',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        fetch: 'readonly',
        AbortSignal: 'readonly',
        setTimeout: 'readonly',
      },
    },
  },
  // Las reglas no se desactivan con comentarios: una excepcion se declara aqui, a la vista.
  { linterOptions: { noInlineConfig: true } },
  { rules: { 'no-empty-pattern': 'off' } },
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...noLeadingSlash],
    },
  },
  {
    // Los errores de Playwright llevan colores ANSI.
    files: ['scripts/report.mjs', 'src/core/knownDefect.ts', 'src/core/summaryReporter.ts'],
    rules: { 'no-control-regex': 'off' },
  },
  {
    // Todas las extensiones que ejecuta Playwright: la regla solo admite .ts.
    files: ['{src,tests}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    plugins: { framework: { rules: { architecture } } },
    rules: { 'framework/architecture': 'error' },
  },
  {
    ...playwright.configs['flat/recommended'],
    files: ['tests/**/*.ts'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/expect-expect': 'off',
      'playwright/no-skipped-test': 'warn',
      'playwright/valid-test-tags': ['error', { allowedTags }],
    },
  },
);
