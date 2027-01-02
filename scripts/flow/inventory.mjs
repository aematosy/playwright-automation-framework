// Lee los Page Objects y componentes de un sitio y devuelve sus localizadores y metodos.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const LOCATOR_METHODS = new Set([
  'getByRole',
  'getByLabel',
  'getByPlaceholder',
  'getByText',
  'getByTestId',
  'getByAltText',
  'getByTitle',
  'locator',
  'frameLocator',
]);

/** Acotan un localizador, asi que el resultado ya no es el mismo elemento. */
const REFINING_METHODS = new Set(['filter', 'first', 'last', 'nth', 'and', 'or']);

/** Valor de un literal del codigo; undefined si depende de una variable. */
function literal(node) {
  if (ts.isStringLiteralLike(node) || ts.isRegularExpressionLiteral(node)) {
    if (!ts.isRegularExpressionLiteral(node)) return node.text;
    const [, source, flags] = /^\/(.*)\/(\w*)$/s.exec(node.text);
    return new RegExp(source, flags);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isObjectLiteralExpression(node)) {
    const entries = node.properties.map((p) =>
      ts.isPropertyAssignment(p) ? [p.name.getText(), literal(p.initializer)] : [undefined, undefined],
    );
    return entries.some(([, value]) => value === undefined) ? undefined : Object.fromEntries(entries);
  }
  return undefined;
}

/**
 * Convierte `page.getByRole('button', { name: 'Login' })` en [['getByRole', 'button', { name: 'Login' }]].
 * Devuelve { chain } si es fijo, { dynamic: true } si depende de parametros u otros miembros, o undefined si no es un localizador.
 */
function parseLocator(node) {
  const chain = [];
  let dynamic = false;
  let isLocator = false;
  let current = node;
  while (ts.isCallExpression(current) && ts.isPropertyAccessExpression(current.expression)) {
    const method = current.expression.name.text;
    if (LOCATOR_METHODS.has(method)) isLocator = true;
    const args = current.arguments.map(literal);
    if (!LOCATOR_METHODS.has(method) || args.includes(undefined)) dynamic = true;
    chain.unshift([method, ...args]);
    current = current.expression.expression;
  }
  if (!isLocator) return undefined;
  const root = current.getText();
  if (root !== 'page' && root !== 'this.page') dynamic = true;
  return dynamic ? { dynamic: true } : { chain };
}

function readClass(node, source, file) {
  const members = [];
  const methods = [];
  const components = [];
  let route;
  const base = node.heritageClauses?.[0]?.types[0]?.expression.getText();
  const lineOf = (n) => source.getLineAndCharacterOfPosition(n.getStart()).line + 1;
  const addMember = (name, expression, isPrivate) => {
    const locator = expression && parseLocator(expression);
    if (locator)
      members.push({ name, isPrivate, line: lineOf(expression), code: expression.getText(), ...locator });
  };
  const visibility = new Map();
  for (const member of node.members) {
    const name = member.name?.getText();
    const isPrivate = !!member.modifiers?.some((m) =>
      [ts.SyntaxKind.PrivateKeyword, ts.SyntaxKind.ProtectedKeyword].includes(m.kind),
    );
    if (ts.isPropertyDeclaration(member)) {
      visibility.set(name, isPrivate);
      if (name === 'path' && member.initializer) route = literal(member.initializer);
      const type = member.type?.getText() ?? '';
      if (/Component$/.test(type)) components.push({ name, type });
      addMember(name, member.initializer, isPrivate);
    }
    if (ts.isConstructorDeclaration(member)) {
      member.body?.statements.forEach((statement) => {
        const e = statement.expression;
        if (!e || !ts.isBinaryExpression(e) || e.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return;
        const field = /^this\.(\w+)$/.exec(e.left.getText())?.[1];
        if (field) addMember(field, e.right, visibility.get(field) ?? false);
      });
    }
    if (ts.isMethodDeclaration(member)) {
      const inline = [];
      const visit = (n) => {
        // En `page.getByX().click()` interesa getByX: las acciones no cambian de elemento.
        const method = ts.isCallExpression(n) && n.expression.name?.text;
        const locator = (LOCATOR_METHODS.has(method) || REFINING_METHODS.has(method)) && parseLocator(n);
        if (locator) inline.push({ line: lineOf(n), code: n.getText(), ...locator });
        else ts.forEachChild(n, visit);
      };
      if (member.body) visit(member.body);
      methods.push({
        name,
        isPrivate,
        line: lineOf(member),
        signature: `${name}(${member.parameters.map((p) => p.getText()).join(', ')})`,
        uses: [...new Set([...(member.body?.getText() ?? '').matchAll(/this\.(\w+)/g)].map((m) => m[1]))],
        inline,
      });
    }
  }
  return {
    file,
    name: node.name?.text ?? '(anonima)',
    kind: base === 'BaseComponent' ? 'component' : 'page',
    path: route,
    members,
    methods,
    components,
  };
}

/** `locator('[data-test="x"]')` es el mismo elemento que `getByTestId('x')`: los iguala para poder compararlos. */
const sameTestId = (chain, attribute) =>
  chain.map((call) => {
    const [method, selector] = call;
    const css = method === 'locator' && /^\[([\w-]+)=(["']?)([^"'\]]+)\2\]$/.exec(selector);
    return css && css[1] === attribute ? ['getByTestId', css[3]] : call;
  });

/** Clases de src/sites/<sitio>/pages y components. */
export function readInventory(site, testIdAttribute = 'data-testid', root = 'src/sites') {
  return ['pages', 'components'].flatMap((folder) => {
    const dir = path.join(root, site, folder);
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir, { recursive: true })
      .map(String)
      .filter((file) => file.endsWith('.ts'))
      .sort()
      .flatMap((file) => {
        const full = path.join(dir, file);
        const source = ts.createSourceFile(
          full,
          fs.readFileSync(full, 'utf-8'),
          ts.ScriptTarget.Latest,
          true,
        );
        return source.statements.filter(ts.isClassDeclaration).map((node) => {
          const found = readClass(node, source, full);
          for (const l of [...found.members, ...found.methods.flatMap((m) => m.inline)]) {
            if (l.chain) l.chain = sameTestId(l.chain, testIdAttribute);
          }
          return found;
        });
      });
  });
}

const serialize = (chain) =>
  JSON.stringify(chain, (_, value) => (value instanceof RegExp ? String(value) : value));

/** Localizadores repetidos: dentro de una clase, o en una pagina que ya usa el componente que lo tiene. */
export function findDuplicates(classes) {
  const duplicates = [];
  const fixed = (c) => [
    ...c.members.filter((m) => m.chain).map((m) => ({ where: `${c.name}.${m.name}`, ...m })),
    ...c.methods.flatMap((m) =>
      m.inline.filter((l) => l.chain).map((l) => ({ where: `${c.name}.${m.name}()`, ...l })),
    ),
  ];
  for (const c of classes) {
    const used = classes.filter((other) => c.components.some((k) => k.type === other.name));
    const seen = new Map(used.flatMap(fixed).map((l) => [serialize(l.chain), l.where]));
    for (const l of fixed(c)) {
      const key = serialize(l.chain);
      if (seen.has(key)) duplicates.push(`${c.file}:${l.line} ${l.where} repite ${seen.get(key)}: ${l.code}`);
      else seen.set(key, l.where);
    }
  }
  return duplicates;
}
