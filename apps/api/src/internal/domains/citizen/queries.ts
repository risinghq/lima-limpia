import { sql } from 'kysely';

import type { DeviceType } from './models';

export const CitizenProfileQueries = {
  upsertLocation: (userId: string, lat: number, lng: number) => sql`
    INSERT INTO citizen_profile (user_id, lat, lng, updated_at)
    VALUES (${userId}, ${lat}::float8, ${lng}::float8, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
      lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      updated_at = NOW()
  `,

  insertPhoto: (userId: string, contentType: string, content: Buffer) => sql<{ id: string }>`
    INSERT INTO citizen_photo (user_id, content_type, content)
    VALUES (${userId}, ${contentType}, ${content})
    RETURNING id
  `,

  findPhoto: (id: string) => sql<{ content_type: string; content: Buffer }>`
    SELECT content_type, content FROM citizen_photo WHERE id = ${id}
  `,

  // A token moves to whoever signed in last on the device.
  upsertPushToken: (token: string, userId: string, deviceType: DeviceType) => sql`
    INSERT INTO push_notification_token (token, user_id, device_type, last_used_at)
    VALUES (${token}, ${userId}, ${deviceType}, NOW())
    ON CONFLICT (token) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      device_type = EXCLUDED.device_type,
      last_used_at = NOW()
  `,

  deletePushToken: (token: string, userId: string) => sql`
    DELETE FROM push_notification_token WHERE token = ${token} AND user_id = ${userId}
  `,

  deletePushTokens: (tokens: readonly string[]) => sql`
    DELETE FROM push_notification_token WHERE token = ANY(${[...tokens]}::text[])
  `,
};
