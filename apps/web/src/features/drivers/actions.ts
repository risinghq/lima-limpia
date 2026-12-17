'use server';

import type { UserWithRole } from '@lima-garbage/api-types';
import { revalidatePath } from 'next/cache';

import { requireProtectedRole } from '@/features/auth/lib';
import { api } from '@/lib/api';

import { type CreateDriverSchema, createDriverSchema, type UpdateDriverSchema, updateDriverSchema } from './schemas';

interface ActionResult {
  error?: string;
}
export async function getDrivers(): Promise<UserWithRole[]> {
  await requireProtectedRole();

  return await api.admin.getDrivers();
}

export async function createDriver(data: CreateDriverSchema): Promise<ActionResult> {
  const validatedFields = createDriverSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Revisa los campos del formulario.' };
  }

  await requireProtectedRole();

  try {
    const { name, email, password } = validatedFields.data;
    await api.admin.createDriver({ name, email, password });
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'No se pudo registrar al chofer.' };
  }

  revalidatePath('/drivers');
  return { error: undefined };
}

export async function updateDriver(data: UpdateDriverSchema): Promise<ActionResult> {
  const validatedFields = updateDriverSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Revisa los campos del formulario.' };
  }

  await requireProtectedRole();

  try {
    const { id, name, email, password } = validatedFields.data;
    await api.admin.updateUser(id, {
      name,
      email,
      ...(password && { password }),
    });
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'No se pudo actualizar al chofer.' };
  }

  revalidatePath('/drivers');
  return { error: undefined };
}
