// Prints the part of an OpenAPI document that a filtered client generator reads:
// the operations named in its config and every component they reach through
// $ref. Two documents with equal slices generate the same client.
//
// Usage: node openapi-slice.mjs <openapi.json> <openapi-generator-config.yaml>

import { readFileSync } from 'node:fs';

const [specPath, configPath] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const operations = operationsOf(readFileSync(configPath, 'utf8'));

const paths = {};
for (const [path, item] of Object.entries(spec.paths ?? {})) {
  for (const [key, value] of Object.entries(item)) {
    if (operations.has(value?.operationId)) {
      paths[path] ??= item.parameters ? { parameters: item.parameters } : {};
      paths[path][key] = value;
    }
  }
}

const components = {};
const pending = [paths];
while (pending.length > 0) {
  for (const ref of refsIn(pending.pop())) {
    const [, , kind, name] = ref.split('/');
    if (components[kind]?.[name] !== undefined) continue;
    const target = spec.components?.[kind]?.[name];
    components[kind] ??= {};
    components[kind][name] = target ?? null;
    if (target !== undefined) pending.push(target);
  }
}

const present = new Set(Object.values(paths).flatMap((item) => Object.values(item).map((op) => op?.operationId)));
const missing = [...operations].filter((id) => !present.has(id));
process.stdout.write(
  JSON.stringify({
    openapi: spec.openapi,
    securitySchemes: spec.components?.securitySchemes,
    missing,
    paths,
    components,
  }),
);

/** The `filter.operations` list of a swift-openapi-generator config. */
function operationsOf(yaml) {
  const ids = new Set();
  let inside = false;
  for (const line of yaml.split('\n')) {
    if (/^\s*operations:\s*$/.test(line)) {
      inside = true;
    } else if (inside && /^\s*-\s+/.test(line)) {
      ids.add(line.replace(/^\s*-\s+/, '').trim());
    } else if (inside && line.trim() !== '') {
      inside = false;
    }
  }
  return ids;
}

function refsIn(node, found = []) {
  if (Array.isArray(node)) {
    for (const child of node) refsIn(child, found);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '$ref' && typeof value === 'string' && value.startsWith('#/components/')) found.push(value);
      else refsIn(value, found);
    }
  }
  return found;
}
