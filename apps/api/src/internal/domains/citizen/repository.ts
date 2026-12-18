import type { DatabaseInterface } from '@/internal/shared/database/database';

import type { Location } from '../locations/models';
import type { DeviceType, Photo } from './models';
import { CitizenProfileQueries } from './queries';

/** Citizen profiles belong to the user, not to a municipality, so they follow a citizen who moves. */
export class CitizenProfileRepository {
  constructor(private readonly db: DatabaseInterface) {}

  async upsertLocation(userId: string, location: Location): Promise<void> {
    await CitizenProfileQueries.upsertLocation(userId, location.lat, location.lng).execute(this.db.kysely);
  }

  async insertPhoto(userId: string, contentType: string, content: Buffer): Promise<string> {
    const { rows } = await CitizenProfileQueries.insertPhoto(userId, contentType, content).execute(this.db.kysely);
    const [row] = rows;
    if (!row) {
      throw new Error('Photo insert returned no row');
    }
    return row.id;
  }

  async findPhoto(id: string): Promise<Photo | null> {
    const { rows } = await CitizenProfileQueries.findPhoto(id).execute(this.db.kysely);
    const [row] = rows;
    return row ? { contentType: row.content_type, content: row.content } : null;
  }

  async upsertPushToken(userId: string, token: string, deviceType: DeviceType): Promise<void> {
    await CitizenProfileQueries.upsertPushToken(token, userId, deviceType).execute(this.db.kysely);
  }

  async deletePushToken(userId: string, token: string): Promise<void> {
    await CitizenProfileQueries.deletePushToken(token, userId).execute(this.db.kysely);
  }

  /** Removes tokens the push service reported as no longer registered, whoever owns them. */
  async deletePushTokens(tokens: readonly string[]): Promise<void> {
    await CitizenProfileQueries.deletePushTokens(tokens).execute(this.db.kysely);
  }
}
