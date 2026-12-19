import 'server-only';
import type {
  AuthUser,
  CoveragePlan,
  District,
  IssueReportSummary,
  MemberRole,
  MetropolitanScorecard,
  Route,
  RouteProposal,
  RoutePlanPreview,
  RoutePlanPreviewRequest,
  RouteProposalSummary,
  RouteRuns,
  RouteTraffic,
  RouteWithDetails,
  Scorecard,
  Session,
  TruckWithDetails,
  UncoveredArea,
  UserWithRole,
} from '@lima-garbage/api-types';
import { cookies } from 'next/headers';

import { isMemberRoleAbsent } from '@/features/auth/roles';
import type { CreateIssueSchema } from '@/features/issues/schemas';
import type { CreateRouteSchema } from '@/features/routes/schemas';

import { ENV } from './env';
import { bearerHeaders, SESSION_COOKIE } from './session';

const HTTP_NO_CONTENT = 204;
const HTTP_SERVICE_UNAVAILABLE = 503;
const ERROR_MESSAGES: Record<number, string> = {
  422: 'El usuario ya ha sido registrado',
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
  }
}

function buildRequestHeaders(options: RequestInit, sessionToken: string | undefined): Headers {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (sessionToken) {
    for (const [name, value] of Object.entries(bearerHeaders(sessionToken))) {
      headers.set(name, value);
    }
  }
  return headers;
}

function resolveCacheConfig(revalidate: number | undefined): RequestInit {
  // Lists change less often. Other requests must always read current data.
  return revalidate === undefined ? { cache: 'no-store' } : { next: { revalidate } };
}

async function assertOk(response: Response): Promise<void> {
  if (response.ok) {
    return;
  }
  const errorData = await response.json().catch(() => ({ error: response.statusText }));
  const message = ERROR_MESSAGES[response.status] || errorData.error || `API Error: ${response.status}`;
  throw new ApiError(message, response.status);
}

async function parseResponseBody<T>(response: Response): Promise<T> {
  if (response.status === HTTP_NO_CONTENT) {
    return null as T;
  }
  const jsonResponse = await response.json();
  if (jsonResponse === null || jsonResponse === undefined) {
    return null as T;
  }
  return 'data' in jsonResponse ? (jsonResponse.data as T) : (jsonResponse as T);
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  apiOptions: { revalidate?: number } = {},
): Promise<T> {
  const url = `${ENV.API_BASE_URL}${endpoint}`;
  const sessionToken = (await cookies()).get(SESSION_COOKIE)?.value;
  const headers = buildRequestHeaders(options, sessionToken);
  const config: RequestInit = { ...options, headers, ...resolveCacheConfig(apiOptions.revalidate) };

  try {
    const response = await fetch(url, config);
    await assertOk(response);
    return await parseResponseBody<T>(response);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(error instanceof Error ? error.message : 'API connection failed', HTTP_SERVICE_UNAVAILABLE, {
      cause: error,
    });
  }
}

function post<T>(endpoint: string, body?: unknown): Promise<T> {
  return request<T>(endpoint, {
    method: 'POST',
    body: body ? JSON.stringify(body) : undefined,
  });
}

function patch<T>(endpoint: string, body: unknown): Promise<T> {
  return request<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
}

/** Lima calendar days, YYYY-MM-DD, both included. */
export interface DayWindow {
  from: string;
  to: string;
}

function windowQuery({ from, to }: DayWindow): string {
  return new URLSearchParams({ from, to }).toString();
}

const admin = {
  getDrivers: () => request<UserWithRole[]>('/api/admin/drivers', {}, { revalidate: 60 }),
  createDriver: (data: { name: string; email: string; password: string }) =>
    post<UserWithRole>('/api/admin/drivers', data),
  createUser: (data: { name: string; email: string; password: string; role: 'admin' | 'supervisor' | 'driver' }) =>
    post<UserWithRole>('/api/admin/users', data),
  updateUser: (id: string, data: { name: string; email: string; password?: string }) =>
    request<UserWithRole>(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  getSupervisors: () => request<UserWithRole[]>('/api/admin/supervisors', {}, { revalidate: 60 }),

  getTrucks: () => request<TruckWithDetails[]>('/api/admin/trucks'),
  getRoutes: () => request<RouteWithDetails[]>('/api/admin/routes', {}, { revalidate: 60 }),
  getOpenIssues: () => request<IssueReportSummary[]>('/api/admin/issues'),
  createRoute: (data: CreateRouteSchema) => post<Route>('/api/admin/routes', data),
  setRouteDepot: (routeId: string, depot: { depot_lat: number; depot_lng: number } | null) =>
    patch<Route>(
      `/api/admin/routes/${encodeURIComponent(routeId)}/depot`,
      depot ?? { depot_lat: null, depot_lng: null },
    ),
  previewRoutePlan: (data: RoutePlanPreviewRequest) => post<RoutePlanPreview>('/api/admin/route-plans/preview', data),
  getUncoveredAreas: (limit: number) =>
    request<UncoveredArea[]>(
      `/api/admin/route-plans/uncovered?${new URLSearchParams({ limit: String(limit) }).toString()}`,
    ),
  createIssue: (data: CreateIssueSchema) => post<{ message: string }>('/api/admin/issues', data),

  getScorecard: (window: DayWindow) => request<Scorecard>(`/api/admin/scorecard?${windowQuery(window)}`),
  getRouteRuns: (routeId: string, window: DayWindow) =>
    request<RouteRuns>(`/api/admin/scorecard/routes/${encodeURIComponent(routeId)}?${windowQuery(window)}`),

  getDistricts: () => request<District[]>('/api/admin/metropolitan'),
  getMetropolitanScorecard: (window: DayWindow) =>
    request<MetropolitanScorecard>(`/api/admin/metropolitan/scorecard?${windowQuery(window)}`),
  getCoveragePlan: (visitsPerWeek: number) =>
    request<CoveragePlan>(`/api/admin/metropolitan/coverage?visits_per_week=${visitsPerWeek}`),
  getRouteTraffic: (routeId: string) =>
    request<RouteTraffic>(`/api/admin/traffic/routes/${encodeURIComponent(routeId)}`),
  getRouteProposals: (routeId: string) =>
    request<RouteProposalSummary[]>(
      `/api/admin/route-proposals?${new URLSearchParams({ route_id: routeId }).toString()}`,
    ),
  getRouteProposal: (id: string) => request<RouteProposal>(`/api/admin/route-proposals/${encodeURIComponent(id)}`),
  proposeRoute: (routeId: string) => post<RouteProposal>('/api/admin/route-proposals', { route_id: routeId }),
  decideRouteProposal: (id: string, decision: 'approve' | 'reject') =>
    post<RouteProposal>(`/api/admin/route-proposals/${encodeURIComponent(id)}/${decision}`),

  getMetropolitanTrucks: () => request<TruckWithDetails[]>('/api/admin/metropolitan/trucks'),
};

const auth = {
  getSession: () => request<{ user: AuthUser; session: Session } | null>('/api/auth/get-session'),
  /** Null for a user with no active member role (a citizen). Rethrows on any other failure. */
  getActiveMemberRole: async (): Promise<MemberRole | null> => {
    try {
      return await request<MemberRole>('/api/auth/organization/get-active-member-role');
    } catch (error) {
      if (error instanceof ApiError && isMemberRoleAbsent(error.status)) {
        return null;
      }
      throw error;
    }
  },
};

export const api = {
  admin,
  auth,
  post,
};
