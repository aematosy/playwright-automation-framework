// Que acciones de los Page Objects, componentes y servicios se alcanzan desde los tests, y que defectos
// conocidos declaran. Usa el compilador de TypeScript: no se confunde con nombres iguales.
import path from 'node:path';
import ts from 'typescript';

const LAYERS = /^src\/sites\/([^/]+)\/(pages|components|api)\//;

/** Texto de un literal; con variables se muestra tal como esta escrito. */
const textOf = (node) => (ts.isStringLiteralLike(node) ? node.text : node.getText().replace(/^`|`$/g, ''));

/** Quita lo que no cambia el valor: parentesis, `as const` y `satisfies`. */
const unwrap = (node) => {
  while (
    node &&
    (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))
  ) {
    node = node.expression;
  }
  return node;
};

export function readUsage(root = process.cwd()) {
  const config = ts.getParsedCommandLineOfConfigFile(
    path.join(root, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: ({ messageText }) => {
        throw new Error(ts.flattenDiagnosticMessageText(messageText, ' '));
      },
    },
  );
  const program = ts.createProgram(config.fileNames, config.options);
  const checker = program.getTypeChecker();
  const relative = (source) => path.relative(root, source.fileName).split(path.sep).join('/');
  const sources = program.getSourceFiles().filter((s) => /^(src|tests)\//.test(relative(s)));
  const lineOf = (node) => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;

  /** Donde se declara lo que nombra un identificador, tambien si se importo con otro nombre. */
  const declarationsOf = (identifier) => {
    let symbol = ts.isShorthandPropertyAssignment(identifier.parent)
      ? checker.getShorthandAssignmentValueSymbol(identifier.parent)
      : checker.getSymbolAtLocation(identifier);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return symbol?.declarations ?? [];
  };

  // Una llamada a un metodo de la clase base puede terminar en el de cualquier clase que lo redefina.
  const overrides = new Map();
  const classes = [];
  for (const source of sources) {
    const visit = (node) => {
      if (ts.isClassDeclaration(node) && node.name) {
        const [, site, layer] = LAYERS.exec(relative(source)) ?? [];
        if (site) classes.push({ node, site, layer, name: node.name.text, file: relative(source) });
        for (const member of node.members) {
          const name = member.name?.getText();
          for (
            let base = checker.getTypeAtLocation(node).getBaseTypes()?.[0];
            base && name;
            base = base.getBaseTypes()?.[0]
          ) {
            for (const inherited of base.getProperty(name)?.declarations ?? []) {
              overrides.set(inherited, [...(overrides.get(inherited) ?? []), member]);
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }

  const isAction = (node) =>
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    (ts.isPropertyDeclaration(node) &&
      !!node.initializer &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)));

  const HIDDEN = ts.ModifierFlags.Private | ts.ModifierFlags.Protected;
  const publicMembers = (type) =>
    type
      .getProperties()
      .filter(({ declarations }) => !declarations?.some((d) => ts.getCombinedModifierFlags(d) & HIDDEN))
      .length;
  const parts = (type) => (type.isUnion() ? type.types : [type]);
  /** Clases del proyecto a las que puede pertenecer un valor, con sus clases base. */
  const classesOf = (type) =>
    parts(type).flatMap((part) => {
      const own = (part.getSymbol()?.declarations ?? []).filter(ts.isClassDeclaration);
      return own.length ? [...own, ...(part.getBaseTypes() ?? []).flatMap(classesOf)] : [];
    });

  /** Llamar a un metodo de una interfaz ejecuta el de cualquier clase que la cumpla. */
  const implementations = (found) => {
    if (!ts.isMethodSignature(found) && !ts.isPropertySignature(found)) return [];
    const shape = checker.getTypeAtLocation(found.parent);
    return classes.flatMap(({ node }) => {
      const members = node.members.filter((m) => isAction(m) && m.name.getText() === found.name.getText());
      return members.length && checker.isTypeAssignableTo(checker.getTypeAtLocation(node), shape)
        ? members
        : [];
    });
  };

  /**
   * Declaraciones alcanzables desde unos nodos, siguiendo llamadas, constructores y funciones, y clases
   * que aparecen por el camino. Un metodo redefinido solo cuenta si su clase es una de ellas.
   */
  const reach = (start, follow = () => true) => {
    const seen = new Set();
    const live = new Set();
    const waiting = new Map();
    /** Clases a las que se accede con una clave que no se puede leer: no se sabe que se usa de ellas. */
    const unreadable = new Set();
    const queue = [...start];
    const enter = (found) => {
      if (seen.has(found) || !/^(src|tests)\//.test(relative(found.getSourceFile()))) return;
      seen.add(found);
      if (!follow(found)) return;
      if (ts.isClassDeclaration(found)) {
        // Nombrar una clase no ejecuta sus metodos: solo lo que hace al crearse.
        queue.push(...found.members.filter((m) => !isAction(m) && !ts.isIndexSignatureDeclaration(m)));
      } else if (isAction(found) || ts.isFunctionDeclaration(found) || ts.isVariableDeclaration(found)) {
        queue.push(found);
      }
      for (const other of [...(overrides.get(found) ?? []), ...implementations(found)]) {
        if (live.has(other.parent)) enter(other);
        else waiting.set(other.parent, [...(waiting.get(other.parent) ?? []), other]);
      }
    };
    const enliven = (node) => {
      if (live.has(node)) return;
      live.add(node);
      waiting.get(node)?.forEach(enter);
    };
    /** Lo que se nombra sin escribir `objeto.metodo`: `const { metodo } = pagina` y `pagina['metodo']`. */
    const indirect = (node) => {
      const properties = (type, name) =>
        parts(type).flatMap((part) => part.getProperty(name)?.declarations ?? []);
      if (ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) {
        const type = checker.getTypeAtLocation(node.parent);
        const key = node.propertyName ?? node.name;
        if (node.dotDotDotToken || ts.isComputedPropertyName(key))
          classesOf(type).forEach((c) => unreadable.add(c));
        else if (ts.isIdentifier(key) || ts.isStringLiteralLike(key))
          properties(type, key.text).forEach(enter);
      }
      if (ts.isElementAccessExpression(node)) {
        const type = checker.getTypeAtLocation(node.expression);
        const keys = parts(checker.getTypeAtLocation(node.argumentExpression));
        // `keyof Pagina` admite todas las claves: no dice cual se usa.
        const isAnyKey = keys.length > 1 && parts(type).some((part) => publicMembers(part) <= keys.length);
        if (!isAnyKey && keys.every((key) => key.isStringLiteral()))
          keys.flatMap((key) => properties(type, key.value)).forEach(enter);
        else classesOf(type).forEach((c) => unreadable.add(c));
      }
    };
    const visit = (node) => {
      indirect(node);
      if (ts.isIdentifier(node)) {
        for (const found of [
          ...declarationsOf(node),
          ...(checker.getTypeAtLocation(node).getSymbol()?.declarations ?? []),
        ]) {
          if (ts.isClassDeclaration(found)) enliven(found);
        }
        declarationsOf(node).forEach(enter);
      }
      ts.forEachChild(node, visit);
    };
    while (queue.length) {
      const next = queue.pop();
      // El propio nombre de lo declarado no cuenta como uso.
      ts.forEachChild(next, (child) => {
        if (child !== next.name) visit(child);
      });
    }
    return { seen, live, unreadable };
  };

  const isSpec = (file) => /^tests\/.+\.spec\.ts$/.test(file);
  // El objeto `test` de un sitio crea todas sus paginas: seguirlo daria por usadas las que el spec no pide.
  const notFixtures = (found) =>
    !(ts.isVariableDeclaration(found) && /\/fixtures\.ts$/.test(relative(found.getSourceFile())));
  const specs = sources
    .filter((source) => isSpec(relative(source)))
    .map((source) => ({ file: relative(source), ...reach([source], notFixtures) }));
  // Fixtures, login previo y sesion: preparan los tests, aunque ningun spec los nombre.
  const preparation = reach(
    sources.filter((s) => {
      const file = relative(s);
      return !isSpec(file) && !LAYERS.test(file) && !file.startsWith('src/core/');
    }),
  );

  const reaches = [preparation, ...specs];
  const usage = classes.map(({ node, site, layer, name, file }) => {
    const actions = node.members.filter(
      (m) =>
        isAction(m) &&
        !m.modifiers?.some((x) =>
          [ts.SyntaxKind.PrivateKeyword, ts.SyntaxKind.ProtectedKeyword].includes(x.kind),
        ),
    );
    return {
      site,
      layer,
      name,
      file: `${file}:${lineOf(node)}`,
      specs: specs.filter(({ live }) => live.has(node)).map((spec) => spec.file),
      isAbstract: !!node.modifiers?.some((x) => x.kind === ts.SyntaxKind.AbstractKeyword),
      prepares: preparation.live.has(node) && actions.some((a) => preparation.seen.has(a)),
      unreadable: reaches.some((from) => from.unreadable.has(node)),
      unused: actions
        .filter((a) => !reaches.some(({ seen }) => seen.has(a)))
        .map((a) => ({ name: a.name.getText(), line: lineOf(a) })),
    };
  });

  const defects = [];
  /** La funcion del nucleo a la que se llama, aunque se importe con otro nombre. */
  const coreFunction = (call) => {
    if (!ts.isIdentifier(call.expression)) return undefined;
    const found = declarationsOf(call.expression)[0];
    return found && /^src\/core\/(knownDefect|accessibility)\.ts$/.test(relative(found.getSourceFile()))
      ? found.name?.getText()
      : undefined;
  };

  /** Valor de una propiedad de un objeto literal; con `{ known }`, el propio nombre. */
  const valueOf = (object, name) => {
    const property = object.properties.find((p) => p.name && textOf(p.name) === name);
    if (!property) return undefined;
    return ts.isShorthandPropertyAssignment(property) ? property.name : property.initializer;
  };

  /** Filas de `for (const { a, b } of [...])` si `node` es una de sus variables, y su nombre en la tabla. */
  const tableOf = (node) => {
    const binding = declarationsOf(node).find(ts.isBindingElement);
    const loop = binding?.parent.parent?.parent?.parent;
    if (!loop || !ts.isForOfStatement(loop)) return undefined;
    let rows = unwrap(loop.expression);
    if (ts.isIdentifier(rows)) rows = unwrap(declarationsOf(rows)[0]?.initializer);
    if (!rows || !ts.isArrayLiteralExpression(rows)) return undefined;
    const objects = rows.elements.map(unwrap);
    if (!objects.every(ts.isObjectLiteralExpression)) return undefined;
    return { column: textOf(binding.propertyName ?? binding.name), rows: objects };
  };

  /** Reglas de axe que declara un valor. Por el tipo: asi se leen las constantes, los `...` y las funciones. */
  const rulesOf = (node) => {
    const types = parts(checker.getTypeAtLocation(node)).filter(
      (type) => !(type.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)),
    );
    // Con `const x: KnownViolations = {...}` el tipo no dice las reglas, pero el valor si.
    if (types.some((type) => type.getStringIndexType() || type.flags & ts.TypeFlags.Any)) {
      const value = ts.isIdentifier(node) && unwrap(declarationsOf(node)[0]?.initializer);
      return value ? rulesOf(value) : undefined;
    }
    return [...new Set(types.flatMap((type) => type.getProperties().map((rule) => rule.name)))];
  };

  for (const source of sources.filter((s) => isSpec(relative(s)))) {
    const file = relative(source);
    // `test`: la linea del test, que es la que da Playwright, y su titulo si se conoce.
    const add = (node, reason, test) =>
      defects.push({ site: file.split('/')[1], file, line: lineOf(node), reason, test });
    const violations = (node, test) => {
      const rules = rulesOf(node);
      if (rules && !rules.length) return;
      add(node, `accesibilidad: ${rules?.join(', ') ?? 'NO VERIFICADO, reglas ilegibles'}`, test);
    };
    const visit = (node, test) => {
      let current = test;
      if (ts.isCallExpression(node)) {
        const [first, second] = node.arguments;
        if (/^test(\.(only|skip|fixme|fail))?$/.test(node.expression.getText()) && first && second) {
          current = { line: lineOf(node), name: first };
        }
        const called = coreFunction(node);
        if (called === 'knownDefect' && first) add(node, textOf(first), current);
        if (called === 'expectAccessible' && second) {
          const table = ts.isIdentifier(second) && tableOf(second);
          if (table) {
            const titles = current && ts.isIdentifier(current.name) && tableOf(current.name);
            for (const row of table.rows) {
              const known = valueOf(row, table.column);
              const title = titles && valueOf(row, titles.column);
              // Sin titulo propio no se sabe que test es el de esta fila.
              if (!known && row.properties.some(ts.isSpreadAssignment))
                add(row, 'accesibilidad: NO VERIFICADO, reglas ilegibles', undefined);
              if (known)
                violations(
                  known,
                  title && ts.isStringLiteralLike(title) ? { ...current, title: title.text } : undefined,
                );
            }
          } else violations(second, current);
        }
      }
      ts.forEachChild(node, (child) => visit(child, current));
    };
    visit(source, undefined);
  }
  return { usage, defects };
}
