import { expect, test } from 'bun:test';

import { TEST_CONFIG } from './config';

test('openapi.json matches the document the server serves; run `bun run openapi` after a route change', async () => {
  const served = await (await fetch(`${TEST_CONFIG.apiBaseUrl}/openapi.json`)).json();
  const committed = await Bun.file(new URL('../openapi.json', import.meta.url)).json();

  expect(committed).toEqual(served);
});
