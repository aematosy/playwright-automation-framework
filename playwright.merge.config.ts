import { defineConfig } from '@playwright/test';

// Solo para unir blobs (npm run report:merge), que define MERGE_DIR.
// `testDir` es obligatorio aqui: los blobs de cada sitio traen una carpeta distinta.
const dir = process.env.MERGE_DIR ?? 'reports/unido';

export default defineConfig({
  testDir: './tests',
  reporter: [
    ['html', { outputFolder: `${dir}/html`, open: 'never' }],
    ['allure-playwright', { resultsDir: `${dir}/allure-results`, detail: true, suiteTitle: false }],
    ['junit', { outputFile: `${dir}/junit.xml` }],
    ['json', { outputFile: `${dir}/results.json` }],
    ['./src/core/summaryReporter.ts', { outputFile: `${dir}/summary.md`, merged: true }],
  ],
});
