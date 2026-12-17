import { OpenAPIHono, z } from '@hono/zod-openapi';
import type { Env } from 'hono';

import { rejectInvalid } from './validation';

/** A router whose routes join the OpenAPI document. */
export function createOpenApiRouter<E extends Env>(): OpenAPIHono<E> {
  return new OpenAPIHono<E>({ defaultHook: rejectInvalid });
}

// Named so every client generator emits one type for it. Left inline, the Kotlin
// generator names it after whichever schema it meets first.
export const CoordinateSchema = z.object({ lat: z.number(), lng: z.number() }).openapi('Coordinate');

export const ErrorSchema = z.object({ error: z.string() }).openapi('Error');

export const ValidationErrorSchema = z
  .object({
    error: z.string(),
    formErrors: z.array(z.string()),
    fieldErrors: z.record(z.string(), z.array(z.string())),
  })
  .openapi('ValidationError');

/** Every successful body wraps its payload in `data`. */
export function jsonData<T extends z.ZodType>(schema: T, description: string) {
  return { content: { 'application/json': { schema: z.object({ data: schema }) } }, description };
}

export function jsonBody<T extends z.ZodType>(schema: T) {
  return { content: { 'application/json': { schema } }, required: true };
}

export function jsonError(description: string) {
  return { content: { 'application/json': { schema: ErrorSchema } }, description };
}

export const validationFailed = {
  content: { 'application/json': { schema: ValidationErrorSchema } },
  description: 'The request does not match its schema',
};
