import { z } from '@hono/zod-openapi';
import { AppRoles } from '@lima-garbage/database';

import { CommonSchemas } from '@/internal/shared/utils/validation';

export const CreateDriverSchema = z.object({
  name: CommonSchemas.name.min(2),
  email: z.email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
});

export const CreateUserSchema = CreateDriverSchema.extend({
  role: z.enum(['admin', 'supervisor', 'driver']),
});

export const UpdateUserSchema = z.object({
  name: CommonSchemas.name.min(2),
  email: z.email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters long').optional(),
});

export const AppRoleSchema = z.enum(AppRoles).openapi('AppRole');

/** A member of the active organization; `role` is the organization role, not the global user role. */
export const UserWithRoleSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    createdAt: z.iso.datetime(),
    role: AppRoleSchema,
  })
  .openapi('UserWithRole');
