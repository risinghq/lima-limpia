import { createAdminHandler } from '@/internal/domains/admin/handler';
import { AdminService } from '@/internal/domains/admin/service';
import { AlertRepository } from '@/internal/domains/alerts/repository';
import { ArrivalAlertService } from '@/internal/domains/alerts/service';
import { AssignmentRepository } from '@/internal/domains/assignments/repository';
import { createAuthHandler } from '@/internal/domains/auth/handler';
import { AuthService } from '@/internal/domains/auth/service';
import { createCitizenHandler } from '@/internal/domains/citizen/handler';
import { CitizenProfileRepository } from '@/internal/domains/citizen/repository';
import { CitizenService } from '@/internal/domains/citizen/service';
import { DelayRepository } from '@/internal/domains/delays/repository';
import { DelayTracker } from '@/internal/domains/delays/service';
import { createDriverHandler } from '@/internal/domains/driver/handler';
import { DriverService } from '@/internal/domains/driver/service';
import { createScorecardHandler } from '@/internal/domains/findings/handler';
import { FindingsRepository } from '@/internal/domains/findings/repository';
import { ScorecardService } from '@/internal/domains/findings/service';
import { createHealthHandler } from '@/internal/domains/health/handler';
import { IssueRepository } from '@/internal/domains/issues/repository';
import { LocationRepository } from '@/internal/domains/locations/repository';
import { createMetropolitanHandler } from '@/internal/domains/metropolitan/handler';
import { MetropolitanRepository } from '@/internal/domains/metropolitan/repository';
import { MetropolitanService } from '@/internal/domains/metropolitan/service';
import { MunicipalityRepository } from '@/internal/domains/municipalities/repository';
import { createPublicHandler } from '@/internal/domains/public/handler';
import { PublicRepository } from '@/internal/domains/public/repository';
import { PublicService } from '@/internal/domains/public/service';
import { createRoutePlanningHandler } from '@/internal/domains/route-planning/handler';
import { RoutePlanningRepository } from '@/internal/domains/route-planning/repository';
import { RoutePlanningService } from '@/internal/domains/route-planning/service';
import { createRouteProposalHandler } from '@/internal/domains/route-proposals/handler';
import { RouteProposalRepository } from '@/internal/domains/route-proposals/repository';
import { RouteProposalService } from '@/internal/domains/route-proposals/service';
import { RouteRepository } from '@/internal/domains/routes/repository';
import { createSupportHandler } from '@/internal/domains/support/handler';
import { SupportRepository } from '@/internal/domains/support/repository';
import { SupportService } from '@/internal/domains/support/service';
import { createTrafficHandler } from '@/internal/domains/traffic/handler';
import { TrafficRepository } from '@/internal/domains/traffic/repository';
import { TrafficService } from '@/internal/domains/traffic/service';
import { TruckRepository } from '@/internal/domains/trucks/repository';
import { UserRepository } from '@/internal/domains/users/repository';
import { loadConfig } from '@/internal/shared/config/config';
import { Database } from '@/internal/shared/database/database';
import {
  createAuthMiddleware,
  createCitizenOnlyMiddleware,
  createImpersonatedSessionMiddleware,
  createPermissionMiddleware,
  createRefuseImpersonationMiddleware,
  createSupportMiddleware,
} from '@/internal/shared/middleware/auth';
import { createCorsMiddleware } from '@/internal/shared/middleware/cors';
import { EmailService } from '@/internal/shared/services/email';
import { OsrmClient } from '@/internal/shared/services/osrm';
import { PushClient } from '@/internal/shared/services/push';

export function createContainer() {
  const config = loadConfig();
  const db = new Database(config.database);

  const truckRepo = new TruckRepository(db);
  const routeRepo = new RouteRepository(db);
  const assignmentRepo = new AssignmentRepository(db);
  const issueRepo = new IssueRepository(db);
  const userRepo = new UserRepository(db);
  const locationRepo = new LocationRepository(db);
  const findingsRepo = new FindingsRepository(db);
  const profileRepo = new CitizenProfileRepository(db);
  const supportRepo = new SupportRepository(db);
  const municipalityRepo = new MunicipalityRepository(db);
  const publicRepo = new PublicRepository(db);
  const metropolitanRepo = new MetropolitanRepository(db);
  const proposalRepo = new RouteProposalRepository(db);
  const planningRepo = new RoutePlanningRepository(db);
  const trafficRepo = new TrafficRepository(db);
  const alertRepo = new AlertRepository(db);

  const emailService = new EmailService(config.email);
  const authService = new AuthService({ config, db, emailService });
  const supportService = new SupportService({ supportRepo, issueRepo, authService });
  const osrm = new OsrmClient(config.routing);
  const adminService = new AdminService({
    truckRepo,
    routeRepo,
    assignmentRepo,
    issueRepo,
    userRepo,
    authService,
    osrm,
  });
  const arrivalAlerts = new ArrivalAlertService({ alertRepo, profileRepo, push: new PushClient(config.push) });
  const delayTracker = new DelayTracker(new DelayRepository(db));
  const driverService = new DriverService({
    assignmentRepo,
    routeRepo,
    issueRepo,
    locationRepo,
    findingsRepo,
    arrivalAlerts,
    delayTracker,
  });
  const citizenService = new CitizenService({
    issueRepo,
    municipalityRepo,
    profileRepo,
    photoBaseUrl: `${config.auth.baseURL}/api/public/photos`,
  });
  const publicService = new PublicService({ publicRepo });
  const scorecardService = new ScorecardService({ findingsRepo });
  const metropolitanService = new MetropolitanService({ metropolitanRepo, scorecardService, truckRepo });
  const proposalService = new RouteProposalService({ proposalRepo, osrm });
  const trafficService = new TrafficService({ trafficRepo });
  const planningService = new RoutePlanningService({ repo: planningRepo, osrm });

  const corsMiddleware = createCorsMiddleware(config);
  const authMiddleware = createAuthMiddleware(authService, supportRepo);
  const permissionMiddleware = createPermissionMiddleware(authService, supportRepo);
  const citizenOnlyMiddleware = createCitizenOnlyMiddleware(authService, supportRepo);
  const supportMiddleware = createSupportMiddleware(authService, supportRepo);
  const impersonatedSessionMiddleware = createImpersonatedSessionMiddleware(authService, supportRepo);

  const authHandler = createAuthHandler(authService, createRefuseImpersonationMiddleware(authService));
  const adminHandler = createAdminHandler(adminService, permissionMiddleware);
  const driverHandler = createDriverHandler(driverService, authMiddleware);
  const citizenHandler = createCitizenHandler(citizenService, citizenOnlyMiddleware);
  const supportHandler = createSupportHandler(
    supportService,
    adminService,
    supportMiddleware,
    impersonatedSessionMiddleware,
  );
  const healthHandler = createHealthHandler();
  const publicHandler = createPublicHandler(publicService, citizenService);
  const scorecardHandler = createScorecardHandler(scorecardService, permissionMiddleware);
  const metropolitanHandler = createMetropolitanHandler(metropolitanService, permissionMiddleware);
  const routeProposalHandler = createRouteProposalHandler(proposalService, permissionMiddleware);
  const planningHandler = createRoutePlanningHandler(planningService, permissionMiddleware);
  const trafficHandler = createTrafficHandler(trafficService, permissionMiddleware);

  return {
    getHandlers: () => ({
      admin: adminHandler,
      auth: authHandler,
      citizen: citizenHandler,
      driver: driverHandler,
      health: healthHandler,
      metropolitan: metropolitanHandler,
      public: publicHandler,
      routePlanning: planningHandler,
      routeProposals: routeProposalHandler,
      scorecard: scorecardHandler,
      support: supportHandler,
      traffic: trafficHandler,
    }),
    getCorsMiddleware: () => corsMiddleware,
  };
}
