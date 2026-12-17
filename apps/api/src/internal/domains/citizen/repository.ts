import { BaseRepository } from '@/internal/shared/repository/base-repository';

import type { Location } from '../locations/models';
import type { DeviceType, Photo } from './models';
import { CitizenProfileQueries } from './queries';

/** Citizen profiles belong to the user, not to a municipality, so they follow a citizen who moves. */
export class CitizenProfileRepository extends BaseRepository {
  async upsertLocation(userId: string, location: Location): Promise<void> {
    await this.executeQuery(CitizenProfileQueries.upsertLocation, [userId, location.lat, location.lng]);
  }

  async insertPhoto(userId: string, contentType: string, content: Buffer): Promise<string> {
    const row = await this.executeQuerySingle<{ id: string }>(CitizenProfileQueries.insertPhoto, [
      userId,
      contentType,
      content,
    ]);
    if (!row) {
      throw new Error('Photo insert returned no row');
    }
    return row.id;
  }

  async findPhoto(id: string): Promise<Photo | null> {
    const row = await this.executeQuerySingle<{ content_type: string; content: Buffer }>(
      CitizenProfileQueries.findPhoto,
      [id],
    );
    return row ? { contentType: row.content_type, content: row.content } : null;
  }

  async upsertPushToken(userId: string, token: string, deviceType: DeviceType): Promise<void> {
    await this.executeQuery(CitizenProfileQueries.upsertPushToken, [token, userId, deviceType]);
  }

  async deletePushToken(userId: string, token: string): Promise<void> {
    await this.executeQuery(CitizenProfileQueries.deletePushToken, [token, userId]);
  }

  /** Removes tokens the push service reported as no longer registered, whoever owns them. */
  async deletePushTokens(tokens: readonly string[]): Promise<void> {
    await this.executeQuery(CitizenProfileQueries.deletePushTokens, [tokens]);
  }
}
