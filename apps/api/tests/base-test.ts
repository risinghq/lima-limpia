import { setDefaultTimeout } from 'bun:test';

import { TEST_CONFIG, TEST_USERS } from './config';
import { Auth } from './helpers/auth';
import { TestClient } from './helpers/client';
import { Database } from './helpers/database';

export interface TestContext {
  client: TestClient;
  auth: Auth;
  db: Database;
}

export class BaseTest {
  ctx!: TestContext;

  async setup(): Promise<TestContext> {
    setDefaultTimeout(TEST_CONFIG.defaultTimeout);

    const client = new TestClient();
    const db = new Database();
    const auth = new Auth(client, db);

    await db.clean();
    auth.clearSessions();

    await this.setupOrganization(db, auth);

    this.ctx = { client, auth, db };
    return this.ctx;
  }

  async teardown(): Promise<void> {
    if (this.ctx?.db) {
      await this.ctx.db.close();
    }
  }

  private async setupOrganization(db: Database, auth: Auth): Promise<void> {
    const orgResult = await db.query<{ id: string }>(
      `INSERT INTO organization (id, name, slug) VALUES (gen_random_uuid(), 'Test Org', 'test-org') RETURNING id`,
    );
    const orgId = orgResult[0]?.id;
    if (!orgId) {
      throw new Error('Failed to create test organization');
    }

    const adminConfig = TEST_USERS.admin;
    const adminId = await auth.ensureUserExists(adminConfig.email, adminConfig.password);

    await db.query(
      `INSERT INTO member (id, "userId", "organizationId", role) 
     VALUES (gen_random_uuid(), $1, $2, $3)`,
      [adminId, orgId, 'owner'],
    );

    const driverConfig = TEST_USERS.driver;
    const driverId = await auth.ensureUserExists(driverConfig.email, driverConfig.password);

    await db.query(
      `INSERT INTO member (id, "userId", "organizationId", role)
     VALUES (gen_random_uuid(), $1, $2, $3)`,
      [driverId, orgId, 'driver'],
    );

    const citizenConfig = TEST_USERS.citizen;
    await auth.ensureUserExists(citizenConfig.email, citizenConfig.password);
  }
}
