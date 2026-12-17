'use server';

import type { RouteWithDetails } from '@lima-garbage/api-types';
import { revalidatePath } from 'next/cache';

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
