'use server';

import type { TruckWithDetails } from '@lima-garbage/api-types';

import { requireProtectedRole } from '@/features/auth/lib';
import { api } from '@/lib/api';

export async function getTrucks(): Promise<TruckWithDetails[]> {
  await requireProtectedRole();

  return await api.admin.getTrucks();
}
