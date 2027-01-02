// Regla de ESLint que protege la arquitectura: que capa puede usar a cual y donde van la configuracion y los localizadores.
// Resuelve la ruta real de cada importacion, asi que da igual como este escrita.
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const ALIAS = { '@core': 'src/core', '@utils': 'src/utils', '@sites': 'src/sites' };

/** Capas que puede usar cada capa. Dentro de `src/sites` y `tests`, ademas, solo del mismo sitio. */
const ALLOWED = {
  core: ['core', 'utils'],
  utils: ['utils'],
  components: ['components', 'data', 'site', 'core', 'utils'],
  pages: ['pages', 'components', 'data', 'api', 'site', 'core', 'utils'],
  api: ['api', 'data', 'site', 'core', 'utils'],
  service: ['api', 'service', 'data', 'site', 'core', 'utils'],
  data: ['data', 'api', 'site', 'core', 'utils'],
  site: ['site', 'data', 'api', 'core', 'utils'],
  session: ['session', 'pages', 'components', 'data', 'api', 'service', 'site', 'core', 'utils'],
  fixtures: ['session', 'pages', 'components', 'data', 'api', 'service', 'site', 'core', 'utils'],
  test: [
    'test',
    'fixtures',
    'session',
    'pages',
    'components',
    'data',
    'api',
    'service',
    'site',
    'core',
    'utils',
  ],
};
const NAMES = {
  core: 'el nucleo',
  utils: 'las utilidades',
  components: 'un componente',
  pages: 'una pagina',
  api: 'un contrato de API',
  service: 'un servicio de API',
  data: 'los datos',
  site: 'un modulo comun del sitio',
  session: 'la sesion',
  fixtures: 'las fixtures',
  test: 'un test',
};

/** Capa y sitio de una ruta relativa a la raiz; undefined si no pertenece a ninguna. */
function layerOf(file) {
  const [top, area, site, ...rest] = file.replace(/\.[jt]s$/, '').split('/');
  if (top === 'tests') return area && site ? { layer: 'test', site: area } : undefined;
  if (top !== 'src') return undefined;
  if (area === 'core' || area === 'utils') return { layer: area };
  if (area !== 'sites' || !rest.length) return undefined;
  const [folder] = rest;
  if (rest.length === 1) return { layer: ['fixtures', 'session'].includes(folder) ? folder : 'site', site };
  if (folder === 'api') return { layer: /Service$/.test(rest.at(-1)) ? 'service' : 'api', site };
  return ['pages', 'components', 'data'].includes(folder) ? { layer: folder, site } : undefined;
}

/** Ruta relativa a la raiz de una importacion del proyecto; undefined si es un paquete. */
function resolve(specifier, file) {
  const [alias, ...rest] = specifier.split('/');
  const target = ALIAS[alias]
    ? path.join(root, ALIAS[alias], ...rest)
    : /^[./]/.test(specifier) && path.resolve(path.dirname(file), specifier);
  return target ? path.relative(root, target).split(path.sep).join('/') : undefined;
}

const LOCATOR = /^(getBy(Role|Text|Label|Placeholder|AltText|Title|TestId)|locator|frameLocator)$/;
const nameOf = (node) => {
  if (node?.type === 'Identifier') return node.name;
  return node?.type === 'TemplateLiteral' ? node.quasis[0].value.cooked : node?.value;
};

export default {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const isInterface = () => ['pages', 'components'].includes(own.layer);
    const file = path.relative(root, context.filename).split(path.sep).join('/');
    const own = layerOf(file);
    const report = (node, message) => context.report({ node, message: `Arquitectura: ${message}` });
    if (!/\.ts$/.test(file))
      return { Program: (node) => report(node, 'el codigo de src/ y tests/ se escribe en archivos .ts.') };
    if (!own)
      return {
        Program: (node) =>
          report(
            node,
            'este archivo no pertenece a ninguna capa. Usa src/core, src/sites/<sitio>/ o tests/<sitio>/.',
          ),
      };

    const checkImport = (node, source, typeOnly = false) => {
      const specifier = source?.value;
      if (typeof specifier !== 'string') return report(node, 'importa con una ruta fija, no calculada.');
      if (/^(node:)?process$/.test(specifier) && own.layer !== 'core')
        return report(node, 'la configuracion se lee solo en src/core/env.ts. Usa env o requiredEnv().');
      const target = resolve(specifier, context.filename);
      const runner =
        target === 'src/core/fixtures' || /^(@playwright\/test|playwright(-core)?(\/.*)?)$/.test(specifier);
      if (own.layer === 'test' && runner && !typeOnly)
        return report(node, 'importa test y expect de las fixtures del sitio.');
      if (target === undefined) return undefined;
      const used = layerOf(target);
      if (!used) return report(node, `"${specifier}" esta fuera de las capas del proyecto.`);
      if (used.site && own.site && used.site !== own.site)
        return report(node, 'un sitio no usa codigo de otro. Lo comun va en src/core.');
      if (own.layer === 'test' && /\.(spec|setup)(\.[jt]s)?$/.test(target))
        return report(node, 'un test no depende de otro.');
      const onlyType = typeOnly && isInterface() && ['api', 'service'].includes(used.layer);
      if (!ALLOWED[own.layer].includes(used.layer) && !onlyType)
        return report(node, `${NAMES[own.layer]} no usa ${NAMES[used.layer]}.`);
      return undefined;
    };
    const isTypeOnly = (node) =>
      node.importKind === 'type' ||
      node.exportKind === 'type' ||
      (node.specifiers?.length > 0 &&
        node.specifiers.every((s) => (s.importKind ?? s.exportKind) === 'type'));

    const checkLocator = (node, name) => {
      if (own.layer === 'test' && LOCATOR.test(name))
        report(node, 'los localizadores van en un Page Object o componente, no en el test.');
    };

    /** `process.platform` se puede usar; `process.env`, o guardar `process` para leerlo despues, no. */
    const checkProcess = (node) => {
      if (own.layer === 'core') return;
      const { parent } = node;
      const reads = parent.type === 'MemberExpression' && parent.object === node && nameOf(parent.property);
      if (!reads || reads === 'env')
        report(node, 'la configuracion se lee solo en src/core/env.ts. Usa env o requiredEnv().');
    };

    return {
      ImportDeclaration: (node) => checkImport(node, node.source, isTypeOnly(node)),
      ExportAllDeclaration: (node) => checkImport(node, node.source, isTypeOnly(node)),
      ExportNamedDeclaration: (node) => node.source && checkImport(node, node.source, isTypeOnly(node)),
      ImportExpression: (node) => checkImport(node, node.source),
      TSImportType: (node) => checkImport(node, node.source ?? node.argument?.literal, true),
      TSExternalModuleReference: (node) => checkImport(node, node.expression),
      'Program:exit'() {
        // Solo la variable global: un metodo o una variable propia pueden llamarse `process`.
        const { globalScope } = context.sourceCode.scopeManager;
        const references = [
          ...globalScope.through,
          ...globalScope.variables.flatMap((v) => (v.defs.length ? [] : v.references)),
        ];
        for (const { identifier } of new Set(references))
          if (identifier.name === 'process') checkProcess(identifier);
      },
      MemberExpression(node) {
        checkLocator(node, nameOf(node.property));
        if (nameOf(node.property) === 'process' && /^(globalThis|global)$/.test(nameOf(node.object) ?? ''))
          checkProcess(node);
        if (
          isInterface() &&
          nameOf(node.property) === 'request' &&
          /(^|\.)page(\.context\(\))?$/.test(context.sourceCode.getText(node.object))
        )
          report(node, 'una pagina no llama a la API: los datos los prepara una fixture.');
      },
      'ObjectPattern > Property': (node) => checkLocator(node, nameOf(node.key)),
    };
  },
};
