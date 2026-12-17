import type { Fix, Stop } from './trip';

export interface CurrentRoute {
  id: string;
  status: string;
  route_name: string;
  truck_name: string;
  stops: Stop[];
}

interface AssignmentBody {
  id: string;
  status: string;
  route_name: string;
  truck_name: string;
  start_lat: number;
  start_lng: number;
  waypoints: { sequence_order: number; lat: number; lng: number }[];
}

/** The most fixes one POST /driver/location accepts. */
export const MAX_FIXES_PER_REQUEST = 100;

/**
 * A driver session against the API, the same calls the mobile apps make. Better Auth rejects a
 * request without an Origin it trusts, and the driver routes need an active organization.
 */
export class DriverClient {
  private cookie = '';

  private constructor(private readonly baseUrl: string) {}

  static async signIn(baseUrl: string, email: string, password: string): Promise<DriverClient> {
    const client = new DriverClient(baseUrl.replace(/\/$/, ''));
    const signIn = await client.request('/auth/sign-in/email', { email, password });
    client.keepCookie(signIn);

    const organizations = (await (await client.request('/auth/organization/list')).json()) as { id: string }[];
    const [organization] = organizations;
    if (!organization) {
      throw new Error(`${email} belongs to no organization.`);
    }
    client.keepCookie(await client.request('/auth/organization/set-active', { organizationId: organization.id }));
    return client;
  }

  async currentRoute(): Promise<CurrentRoute> {
    const { data } = (await (await this.request('/driver/route/current')).json()) as { data: AssignmentBody };
    const waypoints = data.waypoints.toSorted((a, b) => a.sequence_order - b.sequence_order);
    return {
      id: data.id,
      status: data.status,
      route_name: data.route_name,
      truck_name: data.truck_name,
      stops: [{ lat: data.start_lat, lng: data.start_lng }, ...waypoints.map(({ lat, lng }) => ({ lat, lng }))],
    };
  }

  async start(assignmentId: string): Promise<void> {
    await this.request(`/driver/assignments/${assignmentId}/start`, {});
  }

  async complete(assignmentId: string): Promise<void> {
    await this.request(`/driver/assignments/${assignmentId}/complete`, {});
  }

  async sendLocations(points: Fix[]): Promise<void> {
    await this.request('/driver/location', { points });
  }

  private keepCookie(response: Response): void {
    const [cookie] = (response.headers.get('set-cookie') ?? '').split(';');
    if (cookie) {
      this.cookie = cookie;
    }
  }

  /** A GET without a body, a POST with one. */
  private async request(path: string, body?: object): Promise<Response> {
    const headers = {
      Origin: new URL(this.baseUrl).origin,
      'Content-Type': 'application/json',
      ...(this.cookie ? { Cookie: this.cookie } : {}),
    };
    const url = `${this.baseUrl}${path}`;
    const response = await (body === undefined
      ? fetch(url, { headers })
      : fetch(url, { method: 'POST', headers, body: JSON.stringify(body) }));
    if (!response.ok) {
      throw new Error(`${path} answered ${response.status}: ${await response.text()}`);
    }
    return response;
  }
}
