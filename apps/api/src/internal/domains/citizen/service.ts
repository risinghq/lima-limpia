import { BaseService } from '@/internal/shared/services/base-service';
import { allOrganizations, organizationScope, unassignedScope, type WriteScope } from '@/internal/shared/tenancy/scope';
import { NotFoundError, ValidationError } from '@/internal/shared/utils/errors';

import type { CitizenIssueReport, CreateCitizenIssueRequest } from '../issues/models';
import type { IssueRepository } from '../issues/repository';
import type { MunicipalityRepository } from '../municipalities/repository';
import type { DeviceType, Photo } from './models';
import type { CitizenProfileRepository } from './repository';

interface CitizenServiceDependencies {
  issueRepo: IssueRepository;
  municipalityRepo: MunicipalityRepository;
  profileRepo: CitizenProfileRepository;
  // The public address photos are served from, such as https://api.example.pe/api/public/photos.
  photoBaseUrl: string;
}

function isJpeg(content: Buffer): boolean {
  return content.length > 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
}

/**
 * Citizens belong to no municipality: their reports can reach any of them, so this service reads
 * under `allOrganizations` on purpose. Trucks and arrivals are public reads in the `public` domain.
 */
export class CitizenService extends BaseService {
  private readonly issueRepo: IssueRepository;
  private readonly municipalityRepo: MunicipalityRepository;
  private readonly profileRepo: CitizenProfileRepository;
  private readonly photoBaseUrl: string;

  constructor({ issueRepo, municipalityRepo, profileRepo, photoBaseUrl }: CitizenServiceDependencies) {
    super();
    this.issueRepo = issueRepo;
    this.municipalityRepo = municipalityRepo;
    this.profileRepo = profileRepo;
    this.photoBaseUrl = photoBaseUrl;
  }

  async updateLocation(userId: string, lat: number, lng: number): Promise<void> {
    await this.profileRepo.upsertLocation(userId, { lat, lng });
  }

  /** Stores a JPEG and returns its public URL, which a report then carries as `photo_url`. */
  async savePhoto(userId: string, content: Buffer): Promise<{ id: string; url: string }> {
    if (!isJpeg(content)) {
      throw new ValidationError('The photo must be a JPEG image');
    }
    const id = await this.profileRepo.insertPhoto(userId, 'image/jpeg', content);
    return { id, url: `${this.photoBaseUrl}/${id}` };
  }

  async getPhoto(id: string): Promise<Photo> {
    const photo = await this.profileRepo.findPhoto(id);
    if (!photo) {
      throw new NotFoundError('Photo not found');
    }
    return photo;
  }

  async registerPushToken(userId: string, token: string, deviceType: DeviceType): Promise<void> {
    await this.profileRepo.upsertPushToken(userId, token, deviceType);
  }

  async removePushToken(userId: string, token: string): Promise<void> {
    await this.profileRepo.deletePushToken(userId, token);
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
