import { issueTypeLabels } from '@/features/issues/labels';

const percent = new Intl.NumberFormat('es-PE', { style: 'percent', maximumFractionDigits: 0 });
const shortDay = new Intl.DateTimeFormat('es-PE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const longDay = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** The run's share of the route, a fraction from 0 to 1. A run the API could not measure has none. */
export function formatCoverage(share: number | null): string {
  return share === null ? 'Sin datos' : percent.format(share);
}

export function formatMinutesLate(minutes: number | null): string {
  if (minutes === null) {
    return 'Sin datos';
  }
  const rounded = Math.round(minutes);
  if (rounded === 0) {
    return 'A tiempo';
  }
  return rounded > 0 ? `${rounded} min tarde` : `${-rounded} min antes`;
}

/** A YYYY-MM-DD Lima day, as "mar, 16 dic". */
export function formatShortDay(day: string): string {
  return shortDay.format(new Date(`${day}T00:00:00Z`));
}

/** A window as "del 10 al 16 de diciembre" or, across months, "del 30 de noviembre al 6 de diciembre". */
export function formatWindow(from: string, to: string): string {
  const [first, last] = [from, to].map((day) => longDay.format(new Date(`${day}T00:00:00Z`)));
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return sameMonth ? `del ${first.split(' ')[0]} al ${last}` : `del ${first} al ${last}`;
}

const typeLabels: Record<string, string> = issueTypeLabels;

export function formatIssueType(type: string): string {
  return typeLabels[type] ?? typeLabels.other;
}
