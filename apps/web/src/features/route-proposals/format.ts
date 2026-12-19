import type { RouteProposalSummary } from '@lima-garbage/api-types';

const kilometres = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const decidedDay = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', timeZone: 'America/Lima' });

/** What the proposed order saves against the current one, as "2,4 km y 7 min menos". */
export function formatSavings(proposal: RouteProposalSummary): string {
  const km = (proposal.current_distance_m - proposal.proposed_distance_m) / 1000;
  const minutes = Math.round((proposal.current_duration_s - proposal.proposed_duration_s) / 60);
  const distance = `${kilometres.format(km)} km`;
  return minutes > 0 ? `${distance} y ${minutes} min menos` : `${distance} menos`;
}

export function formatDistance(metres: number): string {
  return `${kilometres.format(metres / 1000)} km`;
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** Weekday name for a day_of_week where 0 is Sunday. */
export function formatWeekday(dayOfWeek: number): string {
  return WEEKDAYS[dayOfWeek] ?? '';
}

export function formatDuration(seconds: number): string {
  return `${Math.round(seconds / 60)} min`;
}

/** A decided proposal as "Aprobada el 16 de diciembre". */
export function formatDecision(proposal: RouteProposalSummary): string | null {
  if (proposal.status === 'pending' || proposal.decided_at === null) {
    return null;
  }
  const verb = proposal.status === 'approved' ? 'Aprobada' : 'Rechazada';
  return `${verb} el ${decidedDay.format(new Date(proposal.decided_at))}`;
}
