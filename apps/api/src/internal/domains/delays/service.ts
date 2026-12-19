import type { OrganizationScope } from '@/internal/shared/tenancy/scope';

import { delayStep } from './plan';
import type { DelayRepository } from './repository';

export class DelayTracker {
  constructor(private readonly delayRepo: DelayRepository) {}

  /** Compares the run's last fix with its plan and opens, tracks or closes the run's delay. */
  async check(scope: OrganizationScope, assignmentId: string): Promise<void> {
    const run = await this.delayRepo.findRun(scope, assignmentId);
    if (!run) {
      return;
    }
    const step = delayStep(run.behind, run.delay_open);
    if (step === 'open') {
      await this.delayRepo.openDelay(scope, assignmentId, run.behind);
    } else if (step === 'close') {
      await this.delayRepo.closeDelay(scope, assignmentId);
    } else if (run.delay_open) {
      await this.delayRepo.raisePeak(scope, assignmentId, run.behind);
    }
  }
}
