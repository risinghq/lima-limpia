/**
 * Types of the API contract. schema.gen.ts is generated from apps/api/openapi.json by
 * `bun run generate`; never edit it by hand.
 */
import type { components, paths } from './schema.gen';

type Schemas = components['schemas'];

export type { components, paths };

export type AppRole = Schemas['AppRole'];
export type AuthUser = Schemas['AuthUser'];
export type Session = Schemas['Session'];
export type MemberRole = Schemas['MemberRole'];
export type UserWithRole = Schemas['UserWithRole'];

export type Truck = Schemas['Truck'];
export type TruckWithDetails = Schemas['TruckWithDetails'];
export type Route = Schemas['Route'];
export type RouteWithDetails = Schemas['RouteWithDetails'];
export type RouteWaypoint = Schemas['RouteWaypoint'];
export type RouteAssignment = Schemas['RouteAssignment'];
export type AssignmentWithDetails = Schemas['AssignmentWithDetails'];
export type IssueReportSummary = Schemas['IssueReportSummary'];

export type PublicRoute = Schemas['PublicRoute'];
export type PublicSchedule = PublicRoute['schedules'][number];
export type PublicRouteDetail = Schemas['PublicRouteDetail'];
export type LatLng = Schemas['Coordinate'];
export type PublicStop = PublicRouteDetail['stops'][number];
export type PublicDistrict = Schemas['PublicDistrict'];
export type PublicPosition = Schemas['PublicPosition'];
export type SilentTruck = Schemas['SilentTruck'];
export type Arrival = Schemas['Arrival'];

export type RoutePlanPreview = Schemas['RoutePlanPreview'];
export type RoutePlanPreviewRequest = Schemas['RoutePlanPreviewRequest'];
export type UncoveredArea = Schemas['UncoveredArea'];

export type Scorecard = Schemas['Scorecard'];
export type RouteScore = Schemas['RouteScore'];
export type Hotspot = Schemas['Hotspot'];
export type RouteRuns = Schemas['RouteRuns'];
export type RouteRun = RouteRuns['runs'][number];

export type District = Schemas['District'];
export type DistrictScore = Schemas['DistrictScore'];
export type MetropolitanScorecard = Schemas['MetropolitanScorecard'];
export type CoveragePlan = Schemas['CoveragePlan'];
export type CoverageDistrict = CoveragePlan['districts'][number];

export type RouteTraffic = Schemas['RouteTraffic'];
export type TrafficDayPlan = Schemas['TrafficDayPlan'];

export type RouteProposal = Schemas['RouteProposal'];
export type RouteProposalSummary = Schemas['RouteProposalSummary'];
export type RouteProposalStop = Schemas['RouteProposalStop'];
