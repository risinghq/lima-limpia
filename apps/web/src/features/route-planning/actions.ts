'use server';

import type { RoutePlanPreview } from '@lima-garbage/api-types';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireProtectedRole } from '@/features/auth/lib';
import { api } from '@/lib/api';

const MAX_WAYPOINTS = 48;
const MAX_NAME_LENGTH = 100;
const MIN_NAME_LENGTH = 3;

const coordinateSchema = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

const planSchema = z.object({
  start: coordinateSchema,
  waypoints: z.array(coordinateSchema).min(1).max(MAX_WAYPOINTS),
});

export type PreviewResult = { preview: RoutePlanPreview; error?: undefined } | { preview?: undefined; error: string };

/** Measures a drawn route: street path, time, and the residents it reaches. */
export async function previewPlan(input: unknown): Promise<PreviewResult> {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Marca el inicio y al menos una parada.' };
  }
  await requireProtectedRole();
  try {
    return { preview: await api.admin.previewRoutePlan(parsed.data) };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'No se pudo calcular la ruta.' };
  }
}

const createSchema = planSchema.extend({
  name: z.string().trim().min(MIN_NAME_LENGTH).max(MAX_NAME_LENGTH),
  duration_minutes: z.number().int().min(1).max(1440),
});

/** Saves a drawn route as a draft route with the previewed duration. */
export async function createPlannedRoute(input: unknown): Promise<{ error?: string; id?: string }> {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Escribe un nombre de al menos 3 letras y marca las paradas.' };
  }
  await requireProtectedRole();
  const { name, start, waypoints, duration_minutes } = parsed.data;
  try {
    const route = await api.admin.createRoute({
      name,
      start_lat: start.lat,
      start_lng: start.lng,
      estimated_duration_minutes: duration_minutes,
      waypoints: waypoints.map((point, index) => ({ ...point, sequence_order: index + 1 })),
    });
    revalidatePath('/routes');
    return { id: route.id };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'No se pudo crear la ruta.' };
  }
}
