// Genera Allure en un solo archivo: causas de los fallos, prioridad de cada test y tendencia entre ejecuciones.
import fs from 'node:fs';
import path from 'node:path';

/** De la causa mas concreta a la mas general: un fallo cuenta solo en la primera que coincide. */
const CAUSES = [
  [
    'Entorno: sitio, red o navegador',
    'net::ERR_|NS_ERROR_|ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|Target crashed|browser has been closed',
  ],
  ['Defecto conocido que parece corregido', 'Parece corregido:'],
  ['Aspecto distinto de la captura', 'toHaveScreenshot|A snapshot doesn.t exist'],
  ['Una pantalla no cargo', ' no cargo'],
  ['Resultado distinto del esperado', 'expect\\('],
  ['Tiempo agotado o elemento no encontrado', 'Timeout|waiting for|strict mode violation'],
];

export const categories = [
  ...CAUSES.map(([name, pattern], i) => {
    const earlier = CAUSES.slice(0, i).map(([, p]) => p);
    const not = earlier.length ? `(?!.*(?:${earlier.join('|')}))` : '';
    return { name, messageRegex: `(?s)${not}.*(?:${pattern}).*`, matchedStatuses: ['failed', 'broken'] };
  }),
  {
    name: 'Otra causa',
    messageRegex: `(?s)(?!.*(?:${CAUSES.map(([, p]) => p).join('|')})).*`,
    matchedStatuses: ['failed', 'broken'],
  },
];

/** Agrupa por sitio y funcionalidad y da prioridad a partir de las etiquetas que ya llevan los tests. */
function addLabels(file) {
  const result = JSON.parse(fs.readFileSync(file, 'utf-8'));
  const values = (name) => result.labels.filter((l) => l.name === name).map((l) => l.value);
  const tags = values('tag');
  const site = tags.find((tag) => tag.startsWith('sitio-'))?.replace('sitio-', '');
  const wanted = {
    epic: site,
    feature: values('subSuite')[0]?.split(' > ')[0] ?? values('suite')[0],
    severity: tags.includes('critical') ? 'critical' : 'normal',
  };
  for (const [name, value] of Object.entries(wanted)) {
    if (value && !values(name).length) result.labels.push({ name, value });
  }
  // El nombre del equipo no aporta nada y el reporte se comparte.
  result.labels = result.labels.filter((l) => l.name !== 'host');
  fs.writeFileSync(file, JSON.stringify(result));
  return site;
}

/** Enlaza el reporte con la ejecucion del CI que lo genero. */
function ciExecutor() {
  const { GITHUB_ACTIONS, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_NUMBER } =
    process.env;
  const { JENKINS_URL, BUILD_URL, BUILD_NUMBER, JOB_NAME } = process.env;
  if (GITHUB_ACTIONS) {
    const url = `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`;
    const order = Number(GITHUB_RUN_NUMBER);
    return {
      name: 'GitHub Actions',
      type: 'github',
      buildName: `#${order}`,
      buildOrder: order,
      buildUrl: url,
    };
  }
  if (JENKINS_URL) {
    const order = Number(BUILD_NUMBER);
    return {
      name: 'Jenkins',
      type: 'jenkins',
      buildName: `${JOB_NAME} #${order}`,
      buildOrder: order,
      buildUrl: BUILD_URL,
    };
  }
}

/** Completa los resultados. No necesita Java: Jenkins genera despues el reporte con su plugin. */
export function prepareAllure(dir) {
  const results = path.join(dir, 'allure-results');
  const files = fs.readdirSync(results).filter((n) => n.endsWith('-result.json'));
  const sites = [...new Set(files.map((name) => addLabels(path.join(results, name))).filter(Boolean))].sort();
  // Un reporte unido no trae estos datos: cada parte tenia los suyos.
  const environment = path.join(results, 'environment.properties');
  if (!fs.existsSync(environment)) {
    const { version } = JSON.parse(fs.readFileSync('node_modules/@playwright/test/package.json', 'utf-8'));
    const values = { SITIOS: sites.join(' '), PLAYWRIGHT: version, NODE: process.version };
    fs.writeFileSync(
      environment,
      Object.entries(values)
        .map(([key, value]) => `${key}=${value}\n`)
        .join(''),
    );
  }
  const executor = ciExecutor();
  if (executor) fs.writeFileSync(path.join(results, 'executor.json'), JSON.stringify(executor));
  fs.writeFileSync(path.join(results, 'categories.json'), JSON.stringify(categories, null, 2));
  return { results, sites };
}

/** `run` ejecuta un comando y detiene el script si falla. `historyOf` da la carpeta de la tendencia de unos sitios. */
export function generateAllure(dir, historyOf, run) {
  const { results, sites } = prepareAllure(dir);
  const history = historyOf(sites);
  const previous = path.join(results, 'history');
  // Al repetir el reporte de una ejecucion se conserva su tendencia: no se cuenta a si misma dos veces.
  if (!fs.existsSync(previous)) {
    fs.mkdirSync(previous);
    if (fs.existsSync(history)) fs.cpSync(history, previous, { recursive: true });
  }

  // En un solo archivo: se abre con doble clic, sin servidor.
  const output = path.join(dir, 'allure-report');
  run('allure', ['generate', results, '--single-file', '--clean', '-o', output]);
  fs.cpSync(path.join(output, 'history'), history, { recursive: true });
  return path.join(output, 'index.html');
}
