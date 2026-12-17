'use server';

import type { UserWithRole } from '@lima-garbage/api-types';
import { revalidatePath } from 'next/cache';

import { requireProtectedRole } from '@/features/auth/lib';
import { api } from '@/lib/api';

import {
  type CreateSupervisorSchema,
  createSupervisorSchema,
  type UpdateSupervisorSchema,
  updateSupervisorSchema,
} from './schemas';

interface ActionResult {
  error?: string;
}

export async function getSupervisors(): Promise<UserWithRole[]> {
  await requireProtectedRole();
  return await api.admin.getSupervisors();
}

export async function createSupervisor(data: CreateSupervisorSchema): Promise<ActionResult> {
  const validatedFields = createSupervisorSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Revisa los campos del formulario.' };
  }

  await requireProtectedRole();

  try {
    const { name, email, password } = validatedFields.data;
    await api.admin.createUser({ name, email, password, role: 'supervisor' });
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'No se pudo registrar al supervisor.' };
  }

  revalidatePath('/supervisors');
  return { error: undefined };
}

export async function updateSupervisor(data: UpdateSupervisorSchema): Promise<ActionResult> {
  const validatedFields = updateSupervisorSchema.safeParse(data);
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
    return { error: error instanceof Error ? error.message : 'No se pudo actualizar al supervisor.' };
  }

  revalidatePath('/supervisors');
  return { error: undefined };
}
