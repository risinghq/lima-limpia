// Project rules oxlint has no built-in rule for. Registered in .oxlintrc.json.

// oxlint passes ESTree nodes. The rules read a few fields, so a loose shape is enough.
type Node = { type: string; [key: string]: any };
type Context = {
  sourceCode: { getText(node: Node): string };
  report(problem: { node: Node; message: string }): void;
};

const combinators = new Set(['all', 'allSettled', 'race', 'any']);
const databaseMethods = new Set(['query', 'getClient', 'withTransaction', 'connect']);
const databaseModule = /^pg$|\/shared\/database\/database$/;

function memberName(node: Node): string | undefined {
  return node.type === 'MemberExpression' && !node.computed ? node.property.name : undefined;
}

function* descendants(node: Node): Generator<Node> {
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent') continue;
    for (const child of Array.isArray(value) ? value : [value]) {
      if (child && typeof child.type === 'string') {
        yield child;
        yield* descendants(child);
      }
    }
  }
}

// The leftmost identifier of each type reference: `Pool`, or `pg` in `pg.PoolClient`.
function referencedTypes(annotation: Node | null | undefined): string[] {
  if (!annotation) return [];
  const names: string[] = [];
  for (const node of descendants(annotation)) {
    if (node.type !== 'TSTypeReference') continue;
    let name = node.typeName;
    while (name.type === 'TSQualifiedName') name = name.left;
    if (name.type === 'Identifier') names.push(name.name);
  }
  return names;
}

function keyName(node: Node): string | undefined {
  return node.key?.type === 'Identifier' ? node.key.name : undefined;
}

// node-postgres runs one query at a time per client. Concurrent client.query calls are only
// queued, are deprecated, and are removed in pg@9.
const noConcurrentClientQueries = {
  create(context: Context) {
    return {
      CallExpression(node: Node) {
        const callee = node.callee;
        const combinator = memberName(callee);
        if (combinator === undefined || !combinators.has(combinator)) return;
        if (callee.object.type !== 'Identifier' || callee.object.name !== 'Promise') return;
        for (const argument of node.arguments) {
          const queries = [argument, ...descendants(argument)].some(
            (inner) =>
              inner.type === 'CallExpression' &&
              memberName(inner.callee) === 'query' &&
              /client$/i.test(context.sourceCode.getText(inner.callee.object)),
          );
          if (queries) {
            context.report({
              node: argument,
              message:
                'Do not run queries concurrently on one pg client. Await each query in order, or query the pool.',
            });
          }
        }
      },
    };
  },
};

// SQL on tenant tables must run through a repository's scoped methods. A service that reaches
// for the database itself can write a query with no tenant filter.
//
// A receiver is a database client when its declared type is imported from `pg` or the shared
// database module, or it is a `withTransaction` callback parameter. The match is by declared
// name within the file. A receiver whose text names `db` is refused without a type.
const noServiceDatabaseAccess = {
  create(context: Context) {
    const databaseTypes = new Set<string>();
    const declaredTypes = new Map<string, string[]>();
    const transactionNames = new Set<string>();
    const calls: { node: Node; receiver: Node }[] = [];

    function declare(name: string | undefined, annotation: Node | null | undefined) {
      if (!name) return;
      declaredTypes.set(name, [...(declaredTypes.get(name) ?? []), ...referencedTypes(annotation)]);
    }

    function isDatabaseClient(receiver: Node): boolean {
      if (/\bdb\b/i.test(context.sourceCode.getText(receiver))) return true;
      let name: string | undefined;
      if (receiver.type === 'Identifier') name = receiver.name;
      else if (receiver.type === 'MemberExpression' && receiver.object.type === 'ThisExpression') {
        name = memberName(receiver);
      }
      if (!name) return false;
      if (transactionNames.has(name)) return true;
      return (declaredTypes.get(name) ?? []).some((type) => databaseTypes.has(type));
    }

    return {
      ImportDeclaration(node: Node) {
        if (!databaseModule.test(node.source.value)) return;
        for (const specifier of node.specifiers) databaseTypes.add(specifier.local.name);
      },
      Identifier(node: Node) {
        if (node.typeAnnotation) declare(node.name, node.typeAnnotation);
      },
      PropertyDefinition(node: Node) {
        declare(keyName(node), node.typeAnnotation);
      },
      TSPropertySignature(node: Node) {
        declare(keyName(node), node.typeAnnotation);
      },
      CallExpression(node: Node) {
        const method = memberName(node.callee);
        if (method === undefined || !databaseMethods.has(method)) return;
        calls.push({
          node: node.callee.property,
          receiver: node.callee.object,
        });
        const callback = node.arguments[0];
        if (method === 'withTransaction' && callback?.type === 'ArrowFunctionExpression') {
          for (const parameter of callback.params) {
            if (parameter.type === 'Identifier') transactionNames.add(parameter.name);
          }
        }
      },
      'Program:exit'() {
        for (const { node, receiver } of calls) {
          if (!isDatabaseClient(receiver)) continue;
          context.report({
            node,
            message:
              'Services and handlers do not query the database. Add a method to a repository so the query runs under a scope.',
          });
        }
      },
    };
  },
};

export default {
  meta: { name: 'lima' },
  rules: {
    'no-concurrent-client-queries': noConcurrentClientQueries,
    'no-service-database-access': noServiceDatabaseAccess,
  },
};
