#!/usr/bin/env node
// Compara una grabacion de TestFlow Recorder con los Page Objects de un sitio y dice que reutilizar y que crear.
// Uso: SITE=<sitio> npm run flow:plan -- <grabacion.json> [--live] [--json]
//      npm run flow:check   (sin SITE revisa todos los sitios)
import fs from 'node:fs';
import { readSiteEnv } from '../site-env.mjs';
import { findDuplicates, readInventory } from './inventory.mjs';

const args = process.argv.slice(2);
const options = new Set(args.filter((a) => a.startsWith('--')));
const [file] = args.filter((a) => !a.startsWith('--'));
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const dotenvOnly = fs.existsSync('.env') ? readSiteEnv('', '', ['.env']) : {};
const site = process.env.SITE || dotenvOnly.SITE;
const envName = process.env.ENV || dotenvOnly.ENV;
const testIdOf = (name) => {
  const file = `env/${name}.env`;
  return (fs.existsSync(file) && readSiteEnv(name, '', []).TEST_ID_ATTRIBUTE) || 'data-testid';
};

if (options.has('--check')) {
  const sites = site ? [site] : fs.readdirSync('src/sites');
  const found = sites.flatMap((name) => findDuplicates(readInventory(name, testIdOf(name))));
  found.forEach((d) => console.log(d));
  console.log(`${found.length} localizadores duplicados en ${sites.join(', ')}`);
  process.exit(found.length ? 1 : 0);
}
if (!site) fail('Falta SITE: indica a que sitio pertenece la grabacion');
if (!fs.existsSync(`src/sites/${site}`)) {
  fail(`No existe src/sites/${site}. Crealo antes: npm run new:site -- ${site} <https://url-base>`);
}
const values = readSiteEnv(site, envName, ['.env']);
const get = (key) => process.env[key] || values[key];

if (!file) fail('Uso: SITE=<sitio> npm run flow:plan -- <grabacion.json> [--live] [--json]');
if (!fs.existsSync(file)) fail(`No existe ${file}`);
let recording;
try {
  recording = JSON.parse(fs.readFileSync(file, 'utf-8'));
} catch (error) {
  fail(`${file} no es un JSON valido: ${error.message}`);
}
if (!Array.isArray(recording.actions) || !recording.actions.length) fail('La grabacion no tiene acciones');
if (recording.schemaVersion !== '2.1' && recording.schemaVersion !== '4.0') {
  fail(
    `schemaVersion ${recording.schemaVersion} no soportado: se admiten 2.1 (JSON) y 4.0 (recording.json del ZIP)`,
  );
}

const base = get('BASE_URL') && new URL(get('BASE_URL'));
if (!base) fail(`Falta BASE_URL para SITE=${site}`);
const testIdAttribute = get('TEST_ID_ATTRIBUTE') || 'data-testid';
const classes = readInventory(site, testIdAttribute);
const basePath = base.pathname.replace(/\/$/, '');

/** Ruta dentro de BASE_URL, sin parametros. Las rutas con # se conservan: identifican la pantalla. */
function screenOf(url) {
  const { origin, pathname, hash } = new URL(url);
  if (origin !== base.origin) return { route: url, external: origin };
  const inside = pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
  const route = (inside || '/') + (hash.startsWith('#/') ? hash.split('?')[0] : '');
  return { route };
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** 2 = seguro, 1 = posible, 0 = no. Sigue las reglas de Playwright: sin `exact`, basta con que contenga el texto. */
function textMatch(expected, candidates, exact) {
  const texts = candidates.filter(Boolean);
  if (expected instanceof RegExp) return texts.some((t) => expected.test(t)) ? 1 : 0;
  if (texts.some((t) => (exact ? t.trim() === expected : same(t, expected)))) return 2;
  return !exact && texts.some((t) => t.toLowerCase().includes(expected.toLowerCase())) ? 1 : 0;
}

/** Compara un localizador del framework con los datos grabados del elemento. */
function staticMatch(chain, element, inFrame) {
  const own = chain.filter(([method]) => method !== 'frameLocator');
  if (own.length !== 1 || own.length < chain.length !== inFrame) return 0;
  const [[method, value, opts = {}]] = own;
  const attributes = element.attributes ?? {};
  const names = [element.label, element.text, attributes.ariaLabel, attributes.placeholder];
  switch (method) {
    case 'getByRole':
      if (value !== element.role) return 0;
      return opts.name === undefined ? 1 : textMatch(opts.name, [...names, element.semanticName], opts.exact);
    case 'getByLabel':
      return textMatch(value, [element.label, attributes.ariaLabel], opts.exact);
    case 'getByPlaceholder':
      return textMatch(value, [attributes.placeholder], opts.exact);
    case 'getByText':
      return textMatch(value, [element.text], opts.exact);
    case 'getByTestId':
      return value === attributes.testId ? 2 : 0;
    case 'locator':
      return value === `#${attributes.id}` || element.locators?.some((l) => l.value === value) ? 2 : 0;
    default:
      return 0;
  }
}

/** Localizadores para un elemento nuevo, en el orden de las convenciones del proyecto. */
function suggest(element) {
  const attributes = element.attributes ?? {};
  // Un numero en el nombre suele ser un dato: "Cart, 1 items".
  const stable = (name) => name && name.length <= 60 && !/\d/.test(name);
  const name = [element.label, element.text].find(stable);
  const found = [];
  if (element.role && name) found.push([['getByRole', element.role, { name, exact: true }]]);
  if (stable(element.label)) found.push([['getByLabel', element.label, { exact: true }]]);
  if (stable(attributes.placeholder))
    found.push([['getByPlaceholder', attributes.placeholder, { exact: true }]]);
  if (attributes.testId) found.push([['getByTestId', attributes.testId]]);
  const recorded = element.recommendedLocator;
  // Uno muy largo suele llevar textos enteros o identificadores de sesion.
  if (recorded && recorded.value.length <= 160)
    found.push([['locator', recorded.kind === 'xpath' ? `xpath=${recorded.value}` : recorded.value]]);
  return found.map((chain) => ({ chain }));
}

const print = (chain) =>
  chain
    .map(([method, ...rest]) => {
      const text = rest.map((a) =>
        a && typeof a === 'object' && !(a instanceof RegExp)
          ? `{ ${Object.entries(a)
              .map(([k, v]) => `${k}: ${typeof v === 'string' ? quote(v) : v}`)
              .join(', ')} }`
          : typeof a === 'string'
            ? quote(a)
            : String(a),
      );
      return `${method}(${text.join(', ')})`;
    })
    .join('.');
const quote = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

const pagesByRoute = new Map(classes.filter((c) => c.kind === 'page' && c.path).map((c) => [c.path, c]));

let mainUrl = recording.session?.sourceOrigin;
const steps = recording.actions.map((action) => {
  const element = action.element ?? {};
  // Lo que ocurre en un iframe pertenece a la pantalla que lo contiene.
  const inFrame = !!action.frameId;
  if (!inFrame && action.page?.url) mainUrl = action.page.url;
  const url = mainUrl;
  const screen = screenOf(url);
  const page = pagesByRoute.get(screen.route);
  // Los componentes pueden estar en cualquier pantalla; las paginas, solo en la suya.
  const owners = classes.filter((c) => c.kind === 'component' || (page ? c === page : !screen.external));
  const known = owners.flatMap((owner) => [
    ...owner.members.map((m) => ({
      ...m,
      owner,
      where: `${owner.name}.${m.name}`,
      methods: owner.methods.filter((x) => !x.isPrivate && x.uses.includes(m.name)).map((x) => x.signature),
    })),
    ...owner.methods.flatMap((m) =>
      m.inline.map((l) => ({
        ...l,
        owner,
        where: `${owner.name}.${m.name}()`,
        methods: m.isPrivate ? [] : [m.signature],
      })),
    ),
  ]);
  known.forEach((k) => (k.score = k.chain ? staticMatch(k.chain, element, inFrame) : 0));
  return {
    sequence: action.sequence,
    skip: !!action.skip,
    action,
    element,
    url,
    screen,
    page,
    frames: inFrame ? (action.page?.framePath ?? []).map((f) => f.selector) : [],
    recorded: element.recommendedLocator,
    known: element.recommendedLocator ? known : [],
    suggestions: element.recommendedLocator ? suggest(element) : [],
  };
});

let stopped;
if (options.has('--live')) {
  const external = steps.find((s) => s.screen.external);
  if (steps[0].screen.external) {
    fail(`La grabacion es de ${external.screen.external} y SITE=${site} apunta a ${base.origin}`);
  }
  if (get('PROXY_SERVER')) fail('--live no admite proxy: usa el plan sin --live');
  const { verifyLive } = await import('./live.mjs');
  const user = get('HTTP_USERNAME');
  const runnable = steps.map((s) =>
    s.recorded ? s : { ...s, skip: s.skip || s.action.action === 'assert' },
  );
  const first = runnable.find((s) => !s.skip && !s.recorded);
  if (first)
    fail(`El paso ${first.sequence} (${first.action.action}) no tiene localizador: usa el plan sin --live`);
  stopped = await verifyLive(runnable, {
    startUrl: steps[0].url,
    testIdAttribute,
    contextOptions: {
      ignoreHTTPSErrors: get('IGNORE_HTTPS_ERRORS') === 'true',
      locale: get('LOCALE'),
      timezoneId: get('TIMEZONE'),
      extraHTTPHeaders: get('EXTRA_HEADERS') ? JSON.parse(get('EXTRA_HEADERS')) : undefined,
      httpCredentials: user
        ? { username: user, password: get('HTTP_PASSWORD') ?? '', origin: base.origin }
        : undefined,
    },
    secret: () => {
      const password = get('APP_PASSWORD');
      if (!password) throw new Error('la grabacion oculta la contrasena y falta APP_PASSWORD');
      return password;
    },
  });
}

/** existe = mismo elemento; dudoso = parecido, hay que mirarlo; nuevo = nada lo cubre. */
function classify(step) {
  if (!step.recorded) return { status: 'sin elemento', matches: [], related: [] };
  const verified = step.live === 'comprobado';
  const rank = (k) => {
    if (!verified || !k.live) return k.score;
    // Un localizador que coincide con varios elementos no identifica este por si solo.
    if (k.live.kind === 'mismo') return k.live.count === 1 ? 2 : 1;
    return 0;
  };
  const matches = step.known.filter((k) => rank(k) > 0).sort((a, b) => rank(b) - rank(a));
  const related = verified ? step.known.filter((k) => ['dentro', 'contiene'].includes(k.live?.kind)) : [];
  if (matches.some((k) => rank(k) === 2)) {
    return { status: 'existe', matches: matches.filter((k) => rank(k) === 2), related: [] };
  }
  // Estar dentro del elemento grabado sugiere que ya se cubre; contenerlo solo dice donde esta.
  const inside = related.some((k) => k.live.kind === 'dentro');
  return { status: matches.length || inside ? 'dudoso' : 'nuevo', matches, related };
}

const result = steps.map((step) => {
  const { status, matches, related } = classify(step);
  const usable =
    step.live === 'comprobado'
      ? step.suggestions.filter((s) => s.live.kind === 'mismo' && s.live.count === 1)
      : step.suggestions;
  const ref = (k) => ({
    where: k.where,
    file: `${k.owner.file}:${k.line}`,
    code: k.code,
    methods: k.methods,
  });
  return {
    sequence: step.sequence,
    action: step.action.action,
    // Los datos sensibles no salen de la grabacion.
    value: step.action.sensitive
      ? 'APP_PASSWORD'
      : (step.action.value ?? step.action.checked ?? step.action.key),
    assertion: step.action.assertion,
    skip: step.skip || undefined,
    element: step.element.label || step.element.text || step.element.semanticName,
    route: step.screen.route,
    external: step.screen.external,
    frames: step.frames.length ? step.frames : undefined,
    page: step.page?.name,
    pageFile: step.page?.file,
    status,
    matches: matches.map(ref),
    related: related.map((k) => ({ ...ref(k), relation: k.live.kind })),
    suggested:
      status === 'existe'
        ? undefined
        : usable.map((s) => print([...step.frames.map((f) => ['frameLocator', f]), ...s.chain])),
    live: step.live,
  };
});

if (options.has('--json')) {
  console.log(JSON.stringify({ site, recording: recording.session?.name, stopped, steps: result }, null, 2));
} else {
  const line = (text = '') => console.log(text);
  line(`# ${recording.session?.name ?? file} (${site})`);
  line(
    options.has('--live')
      ? `Comprobado en ${base.origin}${stopped ? `. ATENCION, se detuvo: ${stopped}` : ''}`
      : 'Comparacion solo con los datos grabados. Con --live se comprueba en la pagina real.',
  );
  let route;
  for (const s of result) {
    if (s.route !== route) {
      route = s.route;
      line(
        `\n## ${route} -> ${s.page ? `${s.page} (${s.pageFile})` : s.external ? 'OTRO SITIO' : 'PANTALLA NUEVA'}`,
      );
    }
    const value = s.value === undefined ? '' : ` = ${JSON.stringify(s.value)}`;
    const check = s.assertion
      ? ` ${s.assertion.type}${s.assertion.expected ? ` "${s.assertion.expected}"` : ''}`
      : '';
    line(
      `${s.sequence}. ${s.action}${check} "${s.element ?? ''}"${value}: ${s.status.toUpperCase()}${s.skip ? ' (omitido)' : ''}`,
    );
    if (s.frames) line(`     en iframe: ${s.frames.join(' > ')}`);
    for (const m of s.matches) {
      line(`     ${m.where} ${m.file}${m.methods.length ? ` | metodos: ${m.methods.join(' · ')}` : ''}`);
    }
    for (const m of s.related) line(`     relacionado (${m.relation}): ${m.where} ${m.file} ${m.code}`);
    if (s.suggested?.length) line(`     sugerido: ${s.suggested[0]}`);
    else if (s.status !== 'existe' && s.status !== 'sin elemento')
      line('     sin localizador fiable: revisar a mano');
  }
  const count = (status) => result.filter((s) => s.status === status).length;
  line(`\nexiste ${count('existe')}, dudoso ${count('dudoso')}, nuevo ${count('nuevo')}`);
  if (!result.some((s) => s.assertion)) line('La grabacion no tiene aserciones: hay que proponerlas.');
}
