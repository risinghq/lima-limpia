import { BaseService } from '@/internal/shared/services/base-service';
import { allOrganizations, organizationScope, unassignedScope, type WriteScope } from '@/internal/shared/tenancy/scope';

import type { CitizenIssueReport, CreateCitizenIssueRequest } from '../issues/models';
import type { IssueRepository } from '../issues/repository';
import type { MunicipalityRepository } from '../municipalities/repository';
import type { CitizenProfileRepository } from './repository';

interface CitizenServiceDependencies {
  issueRepo: IssueRepository;
  municipalityRepo: MunicipalityRepository;
  profileRepo: CitizenProfileRepository;
}

/**
 * Citizens belong to no municipality: their reports can reach any of them, so this service reads
 * under `allOrganizations` on purpose. Trucks and arrivals are public reads in the `public` domain.
 */
export class CitizenService extends BaseService {
  private readonly issueRepo: IssueRepository;
  private readonly municipalityRepo: MunicipalityRepository;
  private readonly profileRepo: CitizenProfileRepository;

  constructor({ issueRepo, municipalityRepo, profileRepo }: CitizenServiceDependencies) {
    super();
    this.issueRepo = issueRepo;
    this.municipalityRepo = municipalityRepo;
    this.profileRepo = profileRepo;
  }

  async updateLocation(userId: string, lat: number, lng: number): Promise<void> {
    await this.profileRepo.upsertLocation(userId, { lat, lng });
  }

  /**
   * A report goes to the municipality whose district contains it. Outside every loaded district no
   * municipality serves the place, so the report is stored unassigned rather than sent to one that
   * cannot act on it.
   */
  async reportIssue(userId: string, data: CreateCitizenIssueRequest): Promise<void> {
    const scope = await this.resolveReportScope(data);
    await this.issueRepo.createCitizenIssue(scope, userId, data);
  }

  getUserIssues(userId: string): Promise<CitizenIssueReport[]> {
    return this.issueRepo.findCitizenIssuesByUserId(allOrganizations, userId);
  }

  private async resolveReportScope(point: { lat: number; lng: number }): Promise<WriteScope> {
    const organizationId = await this.municipalityRepo.findCoveringOrganizationId(allOrganizations, {
      lat: point.lat,
      lng: point.lng,
    });
    return organizationId ? organizationScope(organizationId) : unassignedScope;
  }
}
