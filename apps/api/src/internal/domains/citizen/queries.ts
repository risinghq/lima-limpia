export const CitizenProfileQueries = {
  upsertLocation: `
    INSERT INTO citizen_profile (user_id, lat, lng, updated_at)
    VALUES ($1, $2, $3, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
      lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      updated_at = NOW()
  `,

  insertPhoto: `
    INSERT INTO citizen_photo (user_id, content_type, content)
    VALUES ($1, $2, $3)
    RETURNING id
  `,

  findPhoto: `
    SELECT content_type, content FROM citizen_photo WHERE id = $1
  `,

  // A token moves to whoever signed in last on the device.
  upsertPushToken: `
    INSERT INTO push_notification_token (token, user_id, device_type, last_used_at)
    VALUES ($1, $2, $3, NOW())
    ON CONFLICT (token) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      device_type = EXCLUDED.device_type,
      last_used_at = NOW()
  `,

  deletePushToken: `
    DELETE FROM push_notification_token WHERE token = $1 AND user_id = $2
  `,

  deletePushTokens: `
    DELETE FROM push_notification_token WHERE token = ANY($1::text[])
  `,
} as const;
