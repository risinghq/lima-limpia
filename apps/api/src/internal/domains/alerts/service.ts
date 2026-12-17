import type { PushClient } from '@/internal/shared/services/push';
import type { OrganizationScope } from '@/internal/shared/tenancy/scope';

import type { CitizenProfileRepository } from '../citizen/repository';
import type { AlertRepository } from './repository';

// A home farther than this from the route is not on it, however close the truck gets.
const MAX_DISTANCE_METERS = 200;
const ALERT_MINUTES = 10;

const MESSAGE = {
  title: 'El camión está cerca',
  body: 'Llega a tu casa en unos 10 minutos.',
};

interface ArrivalAlertDependencies {
  alertRepo: AlertRepository;
  profileRepo: CitizenProfileRepository;
  push: PushClient;
}

export class ArrivalAlertService {
  private readonly alertRepo: AlertRepository;
  private readonly profileRepo: CitizenProfileRepository;
  private readonly push: PushClient;

  constructor({ alertRepo, profileRepo, push }: ArrivalAlertDependencies) {
    this.alertRepo = alertRepo;
    this.profileRepo = profileRepo;
    this.push = push;
  }

  /** Sends the arrival alert to every citizen the run's truck is now about ten minutes from. */
  async notify(scope: OrganizationScope, assignmentId: string): Promise<void> {
    if (!this.push.enabled) {
      return;
    }
    const tokens = await this.alertRepo.claimDueAlerts(scope, assignmentId, MAX_DISTANCE_METERS, ALERT_MINUTES);
    if (tokens.length === 0) {
      return;
    }
    const dead = await this.push.send(tokens, MESSAGE);
    if (dead.length > 0) {
      await this.profileRepo.deletePushTokens(dead);
    }
  }
}
