'use server';

import type { RouteWithDetails } from '@lima-garbage/api-types';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireProtectedRole } from '@/features/auth/lib';
import { api } from '@/lib/api';

interface ActionResult {
  error?: string;
}
export async function getRoutes(): Promise<RouteWithDetails[]> {
  await requireProtectedRole();

  return await api.admin.getRoutes();
}

const depotSchema = z.object({ depot_lat: z.number().min(-90).max(90), depot_lng: z.number().min(-180).max(180) });

/** Places the depot where the route ends, or clears it with null. */
export async function setRouteDepot(routeId: string, depot: unknown): Promise<ActionResult> {
  const parsed = depot === null ? null : depotSchema.safeParse(depot);
  if (parsed !== null && !parsed.success) {
    return { error: 'Revisa la latitud y la longitud.' };
  }

  await requireProtectedRole();

  try {
    await api.admin.setRouteDepot(routeId, parsed === null ? null : parsed.data);
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'No se pudo guardar el punto final.' };
  }

  revalidatePath(`/routes/${routeId}`);
  revalidatePath('/routes');
  return { error: undefined };
}
