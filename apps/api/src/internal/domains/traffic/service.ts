import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { NotFoundError } from '@/internal/shared/utils/errors';

import { bestDeparture, buildProfile, driveSeconds, type HourFactor } from './profile';
import type { TrafficRepository } from './repository';

/** Trucks start between these Lima hours, so the search for a better start stays inside them. */
const WINDOW = { fromHour: 5, toHour: 20 };

export interface DayPlan {
  day_of_week: number;
  scheduled_start: string;
  expected_minutes: number;
  best_start: string;
  best_minutes: number;
  saving_minutes: number;
}

export interface RouteTraffic {
  route_id: string;
  route_name: string;
  free_flow_minutes: number;
  days: DayPlan[];
}

/**
 * How traffic changes a route's run time, from a Lima default profile that the organization's own
 * completed runs correct hour by hour.
 */
export class TrafficService {
  private readonly trafficRepo: TrafficRepository;

  constructor({ trafficRepo }: { trafficRepo: TrafficRepository }) {
    this.trafficRepo = trafficRepo;
  }

  async profile(scope: OrganizationScope): Promise<HourFactor[]> {
    return buildProfile(await this.trafficRepo.observedRatios(scope));
  }

  async routeTraffic(scope: OrganizationScope, routeId: string): Promise<RouteTraffic> {
    const schedules = await this.trafficRepo.routeSchedules(scope, routeId);
    const [first] = schedules;
    if (!first) {
      if (!(await this.trafficRepo.routeExists(scope, routeId))) {
        throw new NotFoundError('Route not found');
      }
      throw new NotFoundError('The route has no schedule');
    }

    const profile = await this.profile(scope);
    const freeFlowSeconds = first.estimated_duration_minutes * 60;
    const days = schedules.map((s): DayPlan => {
      const scheduledSeconds = s.day_of_week * 86_400 + secondsOfDay(s.start_time);
      const expected = driveSeconds(profile, scheduledSeconds, freeFlowSeconds);
      const best = bestDeparture(profile, s.day_of_week, WINDOW, freeFlowSeconds);
      // A start only moves when it saves at least a minute; otherwise the schedule stays.
      const moves = expected - best.driveSeconds >= 60;
      const chosen = moves ? best : { startSeconds: scheduledSeconds, driveSeconds: expected };
      return {
        day_of_week: s.day_of_week,
        scheduled_start: clock(secondsOfDay(s.start_time)),
        expected_minutes: Math.round(expected / 60),
        best_start: clock(chosen.startSeconds % 86_400),
        best_minutes: Math.round(chosen.driveSeconds / 60),
        saving_minutes: Math.round((expected - chosen.driveSeconds) / 60),
      };
    });
    return {
      route_id: first.route_id,
      route_name: first.route_name,
      free_flow_minutes: first.estimated_duration_minutes,
      days,
    };
  }
}

function secondsOfDay(time: string): number {
  const [h = 0, m = 0, s = 0] = time.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
