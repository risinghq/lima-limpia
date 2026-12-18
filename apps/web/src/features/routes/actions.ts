'use server';

import type { RouteWithDetails } from '@lima-garbage/api-types';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireProtectedRole } from '@/features/auth/lib';
import { api } from '@/lib/api';

import { type CreateRouteSchema, createRouteSchema } from './schemas';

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

export async function createRoute(data: CreateRouteSchema): Promise<ActionResult> {
  const validatedFields = createRouteSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Revisa los campos del formulario.' };
  }

  await requireProtectedRole();

  try {
    await api.admin.createRoute(validatedFields.data);
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'No se pudo crear la ruta.' };
  }

  revalidatePath('/routes');
  return { error: undefined };
}
