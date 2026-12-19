import { BaseService } from '@/internal/shared/services/base-service';
import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { NotFoundError, ValidationError } from '@/internal/shared/utils/errors';

import type { ArrivalAlertService } from '../alerts/service';
import type { AssignmentWithDetails } from '../assignments/models';
import type { AssignmentRepository } from '../assignments/repository';
import type { DelayTracker } from '../delays/service';
import type { FindingsRepository } from '../findings/repository';
import type { CreateDriverIssueRequest } from '../issues/models';
import type { IssueRepository } from '../issues/repository';
import type { LocationFix } from '../locations/models';
import type { LocationRepository } from '../locations/repository';
import type { RouteRepository } from '../routes/repository';

interface DriverServiceDependencies {
  assignmentRepo: AssignmentRepository;
  routeRepo: RouteRepository;
  issueRepo: IssueRepository;
  locationRepo: LocationRepository;
  findingsRepo: FindingsRepository;
  arrivalAlerts: Pick<ArrivalAlertService, 'notify'>;
  delayTracker: Pick<DelayTracker, 'check'>;
}

/** Every method acts for a driver inside the municipality of their active organization. */
export class DriverService extends BaseService {
  private readonly assignmentRepo: AssignmentRepository;
  private readonly routeRepo: RouteRepository;
  private readonly issueRepo: IssueRepository;
  private readonly locationRepo: LocationRepository;
  private readonly findingsRepo: FindingsRepository;
  private readonly arrivalAlerts: Pick<ArrivalAlertService, 'notify'>;
  private readonly delayTracker: Pick<DelayTracker, 'check'>;

  constructor({
    assignmentRepo,
    routeRepo,
    issueRepo,
    locationRepo,
    findingsRepo,
    arrivalAlerts,
    delayTracker,
  }: DriverServiceDependencies) {
    super();
    this.assignmentRepo = assignmentRepo;
    this.routeRepo = routeRepo;
    this.issueRepo = issueRepo;
    this.locationRepo = locationRepo;
    this.findingsRepo = findingsRepo;
    this.arrivalAlerts = arrivalAlerts;
    this.delayTracker = delayTracker;
  }

  async getCurrentRoute(scope: OrganizationScope, driverId: string): Promise<AssignmentWithDetails> {
    const assignment = await this.assignmentRepo.findCurrentByDriverId(scope, driverId);
    if (!assignment) {
      throw new NotFoundError('No upcoming or active route found');
    }

    assignment.waypoints = await this.routeRepo.findWaypointsByRouteId(scope, assignment.route_id);
    return assignment;
  }

  async startAssignment(scope: OrganizationScope, id: string, driverId: string): Promise<void> {
    const started = await this.assignmentRepo.start(scope, id, driverId);
    if (!started) {
      throw new NotFoundError('Assignment not found or could not be started');
    }
  }

  async completeAssignment(scope: OrganizationScope, id: string, driverId: string): Promise<void> {
    const completed = await this.assignmentRepo.complete(scope, id, driverId);
    if (!completed) {
      throw new NotFoundError('Assignment not found or could not be completed');
    }
    // The run is already complete; a failed measurement must not tell the driver otherwise.
    try {
      await this.findingsRepo.measureRun(scope, id);
    } catch (error) {
      console.error(`Could not measure assignment ${id}`, error);
    }
  }

  async recordLocations(scope: OrganizationScope, driverId: string, fixes: LocationFix[]): Promise<void> {
    const assignmentId = await this.locationRepo.recordDriverLocations(scope, driverId, fixes);
    if (!assignmentId) {
      throw new ValidationError('No active assignment found for location update');
    }
    // The fixes are stored; a failed alert must not make the driver's app send them again.
    try {
      await this.arrivalAlerts.notify(scope, assignmentId);
    } catch (error) {
      console.error(`Could not send arrival alerts for assignment ${assignmentId}`, error);
    }
    try {
      await this.delayTracker.check(scope, assignmentId);
    } catch (error) {
      console.error(`Could not check the delay of assignment ${assignmentId}`, error);
    }
  }

  async reportIssue(scope: OrganizationScope, driverId: string, data: CreateDriverIssueRequest): Promise<void> {
    const assignment = await this.assignmentRepo.findActiveByDriverId(scope, driverId);
    if (!assignment) {
      throw new ValidationError('No active assignment found to report an issue');
    }
    await this.issueRepo.createDriverIssue(scope, driverId, assignment.id, data);
  }
}
