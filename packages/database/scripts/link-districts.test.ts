import { afterAll, beforeEach, expect, test } from 'bun:test';

import { db, linkDistricts } from './link-districts.ts';

beforeEach(async () => {
  await db.query('TRUNCATE TABLE organization CASCADE');
  await db.query(
    `INSERT INTO organization (id, name, slug) VALUES
       ('lima', 'Lima', 'lima'), ('callao', 'Callao', 'callao'),
       ('miraflores', 'Miraflores', 'miraflores'), ('surco', 'Surco', 'surco')`,
  );
});

afterAll(async () => {
  await db.end();
});

const links = async () =>
  (
    await db.query<{ district: string; metropolitan: string }>(
      `SELECT district_organization_id AS district, metropolitan_organization_id AS metropolitan
       FROM metropolitan_district ORDER BY district_organization_id`,
    )
  ).rows;

test('links each district to the metropolitan municipality and accepts the same link again', async () => {
  await linkDistricts('lima', ['miraflores', 'surco']);
  await linkDistricts('lima', ['surco']);

  expect(await links()).toEqual([
    { district: 'miraflores', metropolitan: 'lima' },
    { district: 'surco', metropolitan: 'lima' },
  ]);
});

test('refuses a district another metropolitan municipality oversees and links none of the batch', async () => {
  await linkDistricts('callao', ['surco']);

  await expect(linkDistricts('lima', ['miraflores', 'surco'])).rejects.toThrow('surco');

  expect(await links()).toEqual([{ district: 'surco', metropolitan: 'callao' }]);
});

test('refuses an unknown slug before linking anything', async () => {
  await expect(linkDistricts('lima', ['miraflores', 'nowhere'])).rejects.toThrow('nowhere');

  expect(await links()).toEqual([]);
});
