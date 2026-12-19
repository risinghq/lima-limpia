'use server';

import type { RouteProposal, RouteTraffic, RouteWithDetails } from '@lima-garbage/api-types';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';

import { requireProtectedRole } from '@/features/auth/lib';
import { ApiError, api } from '@/lib/api';

const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_BAD_GATEWAY = 502;
const HTTP_SERVICE_UNAVAILABLE = 503;

export interface RouteProposalPage {
  route: RouteWithDetails;
  /** The newest proposal for the route, if any. */
  proposal: RouteProposal | null;
}

interface ActionResult {
  error?: string;
}

export async function getRouteProposalPage(routeId: string): Promise<RouteProposalPage> {
  await requireProtectedRole();
  const [routes, proposals] = await Promise.all([api.admin.getRoutes(), api.admin.getRouteProposals(routeId)]);
  const route = routes.find((candidate) => candidate.id === routeId);
  if (route === undefined) {
    notFound();
  }
  // The API lists proposals newest first.
  const newest = proposals[0];
  const proposal = newest === undefined ? null : await api.admin.getRouteProposal(newest.id);
  return { route, proposal };
}

/** The route's day plan in traffic, or null when the route has no schedule. */
export async function getRouteTraffic(routeId: string): Promise<RouteTraffic | null> {
  await requireProtectedRole();
  try {
    return await api.admin.getRouteTraffic(routeId);
  } catch (error) {
    if (error instanceof ApiError && error.status === HTTP_NOT_FOUND) {
      return null;
    }
    throw error;
  }
}

function proposeError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'No se pudo calcular el orden.';
  }
  switch (error.status) {
    case HTTP_BAD_REQUEST:
      return 'La ruta necesita al menos dos puntos para ordenarlos.';
    case HTTP_CONFLICT:
      return 'El orden actual ya es el más corto.';
    case HTTP_BAD_GATEWAY:
      return 'El servicio de rutas falló. Inténtalo de nuevo en unos minutos.';
    case HTTP_SERVICE_UNAVAILABLE:
      return 'El cálculo de rutas no está activado en este servidor.';
    default:
      return 'No se pudo calcular el orden.';
  }
}

export async function proposeRoute(routeId: string): Promise<ActionResult> {
  await requireProtectedRole();
  try {
    await api.admin.proposeRoute(routeId);
  } catch (error) {
    return { error: proposeError(error) };
  }
  revalidatePath(`/routes/${routeId}`);
  return {};
}

export async function decideRouteProposal(
  routeId: string,
  proposalId: string,
  decision: 'approve' | 'reject',
): Promise<ActionResult> {
  await requireProtectedRole();
  try {
    await api.admin.decideRouteProposal(proposalId, decision);
  } catch (error) {
    if (error instanceof ApiError && error.status === HTTP_CONFLICT) {
      // The API answers 409 for a decided proposal, a truck on the route, or changed stops.
      return {
        error:
          'No se pudo aplicar. Si un camión está en la ruta, espera a que termine. Si cambiaron los puntos, calcula otra propuesta.',
      };
    }
    return { error: 'No se pudo guardar la decisión. Inténtalo de nuevo.' };
  }
  revalidatePath(`/routes/${routeId}`);
  revalidatePath('/routes');
  return {};
}
